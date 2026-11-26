#!/usr/bin/env python3
"""Generate reusable exact-text phrase audio with documented permissive Piper models.

Runs locally, without paid APIs or user recordings. Models and output provenance
are recorded separately. No native-speaker QA is claimed by technical checks.
"""
import argparse
import gc
import hashlib
import json
import logging
import math
import os
import shutil
import subprocess
import sys
import time
import wave
from pathlib import Path

# This file shares its name with the installed Piper package. Running it as a
# script must not import this same file again instead of that package.
if __name__ == '__main__' and sys.path and Path(sys.path[0]).resolve() == Path(__file__).resolve().parent:
    sys.path.pop(0)

import numpy as np
import onnxruntime as ort
import soundfile as sf
from piper import PiperVoice
from piper.config import PiperConfig, SynthesisConfig

CORPUS = Path('/tmp/pt-audio-generation-corpus.json')
VOICES = Path(__file__).with_name('piper-voices.json')
MODELS = Path('/tmp/pt-audio-models/piper')
OUT = Path('/tmp/pt-complete-piper')
MANIFEST = OUT / 'manifest.json'
ERRORS = OUT / 'errors.json'
PROVENANCE = OUT / 'models.json'
SKIP_KOKORO = {'en', 'fr', 'it', 'es', 'pt', 'zh', 'hi', 'ja'}
SKIP_UNCLEARED = {'et_EE-news-medium', 'cy_GB-bu_tts-medium', 'lt_LT-reginute1-medium', 'el_GR-rapunzelina-medium'}

def atomic_json(path, value):
    path.parent.mkdir(parents=True, exist_ok=True)
    temp = path.with_suffix(path.suffix + '.tmp')
    temp.write_text(json.dumps(value, ensure_ascii=False, indent=2) + '\n')
    temp.replace(path)

def sha256(path):
    h = hashlib.sha256()
    with path.open('rb') as f:
        for chunk in iter(lambda: f.read(1024 * 1024), b''):
            h.update(chunk)
    return h.hexdigest()

def download(url, dest):
    if dest.exists() and dest.stat().st_size > 100:
        return
    dest.parent.mkdir(parents=True, exist_ok=True)
    temp = dest.with_suffix(dest.suffix + '.part')
    for attempt in range(3):
        result = subprocess.run(['curl', '--fail', '--location', '--silent', '--show-error',
                                 '--connect-timeout', '30', '--max-time', '300', url,
                                 '--output', str(temp)], capture_output=True, text=True)
        if result.returncode == 0 and temp.exists() and temp.stat().st_size > 100:
            temp.replace(dest)
            return
        if attempt < 2:
            time.sleep(2 * (attempt + 1))
    raise RuntimeError('Model download failed: ' + result.stderr[-400:])

def selected_voices():
    voices = json.loads(VOICES.read_text())
    selected = [v for v in voices if v.get('eligible') and v['languageCode'] not in SKIP_KOKORO
                and v['key'] not in SKIP_UNCLEARED and v['languageCode'] != 'te']
    # NL corpus entries can explicitly select Flemish for Belgian bindings.
    order = {'ru': 0, 'el': 1, 'de': 2, 'nl': 3, 'uk': 4, 'pl': 5}
    return sorted(selected, key=lambda v: (order.get(v['languageCode'], 20), v['key']))

def rows_for(voice, rows):
    language = voice['languageCode']
    found = [r for r in rows if r['languageCode'] == language or
             language == 'no' and r.get('voiceGroup') == 'nb']
    if language == 'nl':
        # Avoid generation duplicates while retaining an actual local accent.
        target = 'nl-BE' if voice['locale'] == 'nl-BE' else None
        result = []
        for row in found:
            locales = [l for l in row['locales'] if (l == target if target else l != 'nl-BE')]
            if locales:
                result.append({**row, 'locales': locales})
        return result
    return found

def validate_audio(path):
    data, rate = sf.read(path, dtype='float32')
    seconds = len(data) / rate
    rms = math.sqrt(float(np.mean(data ** 2))) if len(data) else 0
    peak = float(np.max(np.abs(data))) if len(data) else 0
    if not 0.18 <= seconds <= 20:
        raise ValueError(f'Unexpected duration {seconds:.3f}s')
    if not np.isfinite(data).all() or rms < .001 or peak < .01:
        raise ValueError(f'Silent/non-finite audio (rms={rms}, peak={peak})')
    return seconds, rms, peak

def run():
    global CORPUS, VOICES, MODELS, OUT, MANIFEST, ERRORS, PROVENANCE
    parser = argparse.ArgumentParser()
    parser.add_argument('--only', default='')
    parser.add_argument('--corpus',default=str(CORPUS))
    parser.add_argument('--voices',default=str(VOICES))
    parser.add_argument('--model-dir',default=str(MODELS))
    parser.add_argument('--output-dir',default=str(OUT))
    args = parser.parse_args()
    CORPUS=Path(args.corpus); VOICES=Path(args.voices); MODELS=Path(args.model_dir); OUT=Path(args.output_dir)
    MANIFEST=OUT/'manifest.json'; ERRORS=OUT/'errors.json'; PROVENANCE=OUT/'models.json'
    only = set(args.only.split(',')) if args.only else set()
    corpus = json.loads(CORPUS.read_text())
    manifest = json.loads(MANIFEST.read_text()) if MANIFEST.exists() else []
    errors = json.loads(ERRORS.read_text()) if ERRORS.exists() else []
    models = json.loads(PROVENANCE.read_text()) if PROVENANCE.exists() else []
    existing = {(r['key'], r['modelKey']): r for r in manifest}
    OUT.mkdir(exist_ok=True)
    for voice in selected_voices():
        if only and voice['languageCode'] not in only:
            continue
        rows = rows_for(voice, corpus['unique'])
        if not rows:
            continue
        needed = [r for r in rows if (r['key'], voice['key']) not in existing or
                  not Path(existing[(r['key'], voice['key'])]['localPath']).exists()]
        if not needed:
            print(json.dumps({'model': voice['key'], 'status': 'already-complete', 'phrases': len(rows)}), flush=True)
            continue
        print(json.dumps({'model': voice['key'], 'status': 'loading', 'phrases': len(needed)}), flush=True)
        model = MODELS / (voice['key'] + '.onnx')
        config_path = MODELS / (voice['key'] + '.onnx.json')
        try:
            download(voice['modelUrl'], model)
            download(voice['configUrl'], config_path)
            config = json.loads(config_path.read_text())
            if config.get('phoneme_type') == 'text' and voice['languageCode'] not in {'vi'}:
                raise ValueError('This model requires an independently verified custom text phonemizer')
            so = ort.SessionOptions()
            so.intra_op_num_threads = 2
            so.inter_op_num_threads = 1
            so.log_severity_level = 3
            session = ort.InferenceSession(str(model), sess_options=so, providers=['CPUExecutionProvider'])
            piper = PiperVoice(session=session, config=PiperConfig.from_dict(config), download_dir=MODELS)
            model_hash = sha256(model)
            if voice.get('modelSha256') and model_hash != voice['modelSha256']:
                raise ValueError('Downloaded model does not match the approved voice checksum')
            model_record = {**voice, 'modelSha256': model_hash, 'configSha256': sha256(config_path),
                            'piperVersion': '1.8.0', 'generatedAt': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime())}
            models = [v for v in models if v['key'] != voice['key']] + [model_record]
            atomic_json(PROVENANCE, models)
        except Exception as error:
            errors.append({'model': voice['key'], 'stage': 'model', 'error': str(error)})
            atomic_json(ERRORS, errors)
            print(json.dumps({'model': voice['key'], 'error': str(error)}), flush=True)
            continue
        success = 0
        target = OUT / voice['locale']
        target.mkdir(exist_ok=True)
        for row in needed:
            stem = row['id'].replace('_', '-') + '-' + row['key'][:12]
            wav = target / (stem + '.wav')
            mp3 = target / (stem + '.mp3')
            try:
                length_scale = voice.get('lengthScale')
                padding = float(voice.get('paddingSeconds', 0))
                if length_scale is not None and not 0.5 <= float(length_scale) <= 3:
                    raise ValueError('Unsupported synthesis length scale')
                if not 0 <= padding <= 0.5:
                    raise ValueError('Unsupported silence padding')
                with wave.open(str(wav), 'wb') as f:
                    piper.synthesize_wav(row['native'], f, syn_config=SynthesisConfig(speaker_id=0, length_scale=length_scale))
                try:
                    validate_audio(wav)
                except ValueError as error:
                    data, rate = sf.read(wav)
                    if len(data) / rate >= .18 or 'Unexpected duration' not in str(error):
                        raise
                    # Some one-syllable words are unnaturally hurried at the
                    # model default. Re-synthesize the exact same native text
                    # with the model's documented duration setting, not a
                    # post-processing speed/pitch change or extra spoken text.
                    length_scale = 2.5
                    with wave.open(str(wav), 'wb') as f:
                        piper.synthesize_wav(row['native'], f,
                            syn_config=SynthesisConfig(speaker_id=0, length_scale=length_scale))
                    validate_audio(wav)
                padding_filter = ['-af', f'adelay={round(padding * 1000)}:all=1,apad=pad_dur={padding}'] if padding else []
                subprocess.run(['ffmpeg', '-nostdin', '-hide_banner', '-loglevel', 'error', '-y',
                                '-i', str(wav), *padding_filter, '-codec:a', 'libmp3lame', '-b:a', '80k', '-ac', '1',
                                '-map_metadata', '-1', str(mp3)], check=True)
                duration, rms, peak = validate_audio(mp3)
                subprocess.run(['ffmpeg', '-nostdin', '-hide_banner', '-loglevel', 'error', '-i', str(mp3),
                                '-f', 'null', '-'], check=True, capture_output=True)
                record = {'key': row['key'], 'id': row['id'], 'native': row['native'],
                          'languageCode': row['languageCode'], 'voiceGroup': row.get('voiceGroup'),
                          'locale': voice['locale'], 'appliesToLocales': row['locales'], 'bindings': row['bindings'],
                          'url': '/assets/audio/' + voice['locale'] + '/' + mp3.name,
                          'localPath': str(mp3), 'sha256': sha256(mp3), 'byteLength': mp3.stat().st_size,
                          'durationSeconds': duration, 'rms': rms, 'peak': peak,
                          'sourceUrl': voice['proofUrl'], 'proofUrl': voice['proofUrl'],
                          'modelUrl': voice['modelUrl'], 'modelKey': voice['key'], 'modelSha256': model_hash,
                          'modelRevision': voice.get('sourceRevision'), 'configSha256': sha256(config_path),
                          'license': voice['license'], 'dataset': voice['dataset'],
                          'attribution': voice.get('attribution') or 'Generated locally with Piper ' + voice['key'] + '; ' + voice['license'],
                          'generated': True, 'sourceVerified': True, 'nativeReview': False,
                          'generationSettings': {'speakerId': 0, 'lengthScale': length_scale, 'paddingSeconds': padding},
                          'verification': 'exact transcript/model-language/licence and media checks; not native-speaker review'}
                manifest = [r for r in manifest if (r['key'], r['modelKey']) != (row['key'], voice['key'])] + [record]
                existing[(row['key'], voice['key'])] = record
                for old_error in errors:
                    if old_error.get('model') == voice['key'] and old_error.get('key') == row['key']:
                        old_error['resolved'] = True
                if errors:
                    atomic_json(ERRORS, errors)
                atomic_json(MANIFEST, manifest)
                wav.unlink()
                success += 1
            except Exception as error:
                errors.append({'model': voice['key'], 'key': row['key'], 'native': row['native'],
                               'stage': 'synthesis', 'error': str(error)})
                atomic_json(ERRORS, errors)
        print(json.dumps({'model': voice['key'], 'status': 'complete', 'generated': success,
                          'total': len(rows), 'manifestTotal': len(manifest)}), flush=True)
        del piper, session
        gc.collect()
        # Retain provenance hashes, not all large downloadable neural models.
        if voice['languageCode'] not in {'ru', 'el'} or shutil.disk_usage('/tmp').free < 1200 * 1024 * 1024:
            model.unlink(missing_ok=True)
    print(json.dumps({'status': 'finished', 'clips': len(manifest), 'errors': len(errors)}), flush=True)

if __name__ == '__main__':
    logging.basicConfig(level=logging.ERROR)
    run()
