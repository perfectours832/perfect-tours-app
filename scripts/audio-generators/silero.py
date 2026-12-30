#!/usr/bin/env python3
"""Generate licensed CIS phrase assets from exact current dictionary text."""
import argparse, hashlib, json, math, os, subprocess, time, wave
from pathlib import Path
import numpy as np
import torch
from torch.package import PackageImporter

ROOT=Path('/tmp/pt-complete-silero')
MODEL=Path('/tmp/pt-audio-models/silero/v5_cis_base_nostress.pt')
MODEL_URL='https://models.silero.ai/models/tts/ru/v5_cis_base_nostress.pt'
SPEAKERS={
    'ka':('kat_vika','ka-GE'),
    'hy':('hye_zara','hy-AM'),
    'az':('aze_gamat','az-AZ'),
    'ky':('kir_nurgul','ky-KG'),
    'tg':('tgk_onaoy','tg-TJ'),
    'uz':('uzb_saida','uz-UZ'),
    'kk':('kaz_zhadyra','kk-KZ'),
}

def main():
    global ROOT, MODEL
    parser=argparse.ArgumentParser()
    parser.add_argument('--languages',nargs='*',default=list(SPEAKERS))
    parser.add_argument('--model',default=str(MODEL))
    parser.add_argument('--output-dir',default=str(ROOT))
    parser.add_argument('--corpus',default='/tmp/pt-audio-generation-corpus.json')
    args=parser.parse_args()
    ROOT=Path(args.output_dir); MODEL=Path(args.model)
    torch.set_num_threads(2)
    torch.set_num_interop_threads(1)
    corpus=json.loads(Path(args.corpus).read_text())
    ROOT.mkdir(exist_ok=True)
    manifest_file=ROOT/'manifest.json'
    entries=json.loads(manifest_file.read_text()) if manifest_file.exists() else []
    completed={x['key']:x for x in entries}
    errors=[]
    model=PackageImporter(str(MODEL)).load_pickle('tts_models','model')
    model.to(torch.device('cpu'))
    model_hash=hashlib.sha256(MODEL.read_bytes()).hexdigest()
    for language in args.languages:
        speaker,locale=SPEAKERS[language]
        assert speaker in model.speakers
        selected=[x for x in corpus['unique'] if x['languageCode']==language]
        directory=ROOT/locale
        directory.mkdir(exist_ok=True)
        for item in selected:
            if item['key'] in completed and Path(completed[item['key']]['localPath']).is_file():
                continue
            started=time.time()
            filename=item['id'].replace('_','-')+'-'+item['key'][:12]+'.mp3'
            mp3=directory/filename
            wav=directory/(filename[:-4]+'.wav')
            try:
                with torch.inference_mode():
                    audio=model.apply_tts(text=item['native'],speaker=speaker,sample_rate=48000)
                data=audio.detach().cpu().numpy().astype(np.float32)
                duration=len(data)/48000
                rms=float(np.sqrt(np.mean(data.astype(np.float64)**2)))
                peak=float(np.max(np.abs(data)))
                if not (0.2<=duration<=20 and rms>0.0001 and peak>0.001 and np.isfinite(data).all()):
                    raise ValueError(f'Invalid audio duration={duration:.3f}s rms={rms:.6g} peak={peak:.6g}')
                pcm=(np.clip(data,-1,1)*32767).astype('<i2')
                with wave.open(str(wav),'wb') as out:
                    out.setnchannels(1);out.setsampwidth(2);out.setframerate(48000);out.writeframes(pcm.tobytes())
                subprocess.run(['ffmpeg','-nostdin','-v','error','-y','-i',str(wav),'-codec:a','libmp3lame','-b:a','96k','-ar','24000',str(mp3)],check=True)
                probe=json.loads(subprocess.check_output(['ffprobe','-v','error','-show_entries','format=duration','-of','json',str(mp3)]))
                subprocess.run(['ffmpeg','-nostdin','-v','error','-i',str(mp3),'-f','null','-'],check=True)
                body=mp3.read_bytes()
                entry={
                    'key':item['key'],'id':item['id'],'native':item['native'],
                    'languageCode':language,'locale':locale,'voiceGroup':item['voiceGroup'],
                    'appliesToLocales':item['locales'],'bindings':item['bindings'],
                    'localPath':str(mp3),'url':'/assets/audio/'+locale+'/'+filename,
                    'byteLength':len(body),'sha256':hashlib.sha256(body).hexdigest(),
                    'durationSeconds':float(probe['format']['duration']),'rawDurationSeconds':duration,
                    'rms':rms,'peak':peak,'mimeType':'audio/mpeg',
                    'generated':True,'sourceVerified':True,'nativeReview':False,
                    'sourceText':item['native'],'speaker':speaker,
                    'sourceUrl':'https://github.com/snakers4/silero-models#v5-cis-base-models',
                    'license':'MIT','licenseUrl':'https://github.com/snakers4/silero-models/blob/master/LICENSE_CIS',
                    'attribution':'Silero Team, v5_cis_base_nostress, '+speaker,
                    'modelUrl':MODEL_URL,'modelSha256':model_hash,'modelBytes':MODEL.stat().st_size,
                    'modelLicenseEvidence':'README V5 CIS Base Models explicitly MIT; LICENSE_CIS (Copyright 2025-present Silero Team). Main repository NC licence excludes these base models.',
                    'verification':'Exact native source text and permitted built-in language voice; decoded, duration and nonzero-energy checked. No separate native-speaker pronunciation review.',
                    'modifications':'Local neural synthesis; mono MP3 96 kbps at 24 kHz from original 48 kHz output.',
                    'generatedAt':'2026-11-16'
                }
                completed[item['key']]=entry
                manifest_file.write_text(json.dumps(list(completed.values()),ensure_ascii=False,indent=2)+'\n')
                print(json.dumps({'language':language,'id':item['id'],'seconds':round(duration,3),'elapsed':round(time.time()-started,2),'complete':len(completed)},ensure_ascii=False),flush=True)
                wav.unlink()
            except Exception as error:
                errors.append({'key':item['key'],'language':language,'id':item['id'],'native':item['native'],'error':str(error)})
                (ROOT/'errors.json').write_text(json.dumps(errors,ensure_ascii=False,indent=2)+'\n')
                print(json.dumps(errors[-1],ensure_ascii=False),flush=True)
        print(json.dumps({'pack':language,'expected':len(selected),'completed':sum(x['languageCode']==language for x in completed.values())}),flush=True)
    print(json.dumps({'total':len(completed),'errors':len(errors)}),flush=True)

if __name__=='__main__':main()
