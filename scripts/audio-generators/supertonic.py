#!/usr/bin/env python3
"""Produce permanent phrase audio with the licensed, pinned Supertonic 3 model."""
import argparse, hashlib, json, subprocess, time
from pathlib import Path
import numpy as np
import soundfile as sf
from supertonic import TTS

def checksum(p): return hashlib.sha256(Path(p).read_bytes()).hexdigest()
def main():
    p=argparse.ArgumentParser()
    p.add_argument('--model-dir',default='/tmp/pt-audio-models/supertonic-3')
    p.add_argument('--corpus',default='/tmp/pt-audio-generation-corpus.json')
    p.add_argument('--output-dir',default='/tmp/pt-complete-supertonic')
    p.add_argument('--groups',nargs='+',default=['et','hr','id','ko','tr','lt','ar'])
    args=p.parse_args(); model=Path(args.model_dir); out=Path(args.output_dir);out.mkdir(parents=True,exist_ok=True)
    revision=(model/'source-revision.txt').read_text().strip()
    model_hashes={str(f.relative_to(model)):checksum(f) for f in sorted(model.rglob('*.onnx'))}
    style_hash=checksum(model/'voice_styles/F1.json')
    tts=TTS(model='supertonic-3',model_dir=model,auto_download=False,intra_op_num_threads=2,inter_op_num_threads=1)
    style=tts.get_voice_style('F1'); manifest=out/'manifest.json'
    entries={r['key']:r for r in json.loads(manifest.read_text())} if manifest.exists() else {}
    corpus=json.loads(Path(args.corpus).read_text())['unique']; failures=[]
    for group in args.groups:
        assert group in ['et','hr','id','ko','tr','lt','ar','el'], 'Only explicitly supported, reviewed language groups'
        rows=[r for r in corpus if r['voiceGroup']==group]; started=time.time()
        for row in rows:
            if row['key'] in entries and Path(entries[row['key']]['localPath']).exists(): continue
            try:
                np.random.seed(7)
                wav,duration=tts.synthesize(row['native'],voice_style=style,lang=group,speed=1.0,total_steps=8)
                samples=np.asarray(wav).reshape(-1)[:int(float(np.asarray(duration).reshape(-1)[0])*tts.sample_rate)]
                rms=float(np.sqrt(np.mean(samples**2))); raw_duration=len(samples)/tts.sample_rate
                if not np.isfinite(samples).all() or raw_duration<0.08 or raw_duration>20 or rms<0.001: raise ValueError('Invalid generated audio signal')
                # Preserve speech; short silence protects the initial consonant and playback ending.
                samples=np.pad(samples,(int(tts.sample_rate*.05),int(tts.sample_rate*.05)))
                folder=out/group; folder.mkdir(exist_ok=True)
                name=row['id'].replace('_','-')+'-'+row['key'][:12]
                raw=folder/(name+'.wav'); media=folder/(name+'.mp3')
                sf.write(raw,samples,tts.sample_rate,subtype='PCM_16')
                subprocess.run(['ffmpeg','-nostdin','-v','error','-y','-i',str(raw),'-ac','1','-ar','24000','-codec:a','libmp3lame','-b:a','80k',str(media)],check=True)
                subprocess.run(['ffmpeg','-nostdin','-v','error','-i',str(media),'-f','null','-'],check=True)
                duration=float(subprocess.check_output(['ffprobe','-v','error','-show_entries','format=duration','-of','default=noprint_wrappers=1:nokey=1',str(media)]))
                entries[row['key']]={**row,'provider':'supertonic','locale':group,'appliesToLocales':row['locales'],
                    'localPath':str(media),'url':'/assets/audio/'+group+'/'+media.name,'sha256':checksum(media),
                    'byteLength':media.stat().st_size,'durationSeconds':duration,'rms':rms,'rawDurationSeconds':raw_duration,
                    'generated':True,'nativeReview':False,'sourceVerified':True,'voice':'F1','model':'Supertonic 3',
                    'attribution':'Generated locally with Supertonic 3 (Supertone), built-in F1; model OpenRAIL-M',
                    'license':'OpenRAIL-M','licenseUrl':f'https://huggingface.co/Supertone/supertonic-3/blob/{revision}/LICENSE',
                    'licenseAppliesTo':'model','sourceUrl':'https://huggingface.co/Supertone/supertonic-3',
                    'modelRevision':revision,'modelHashes':model_hashes,'styleSha256':style_hash,
                    'verification':'Exact native text, supported language, licensed preset; decoding and nonzero signal checked. No independent native-speaker review.',
                    'generationSettings':{'steps':8,'speed':1.0,'seed':7,'preset':'F1','paddingSeconds':.05}}
                temporary=manifest.with_suffix('.tmp');temporary.write_text(json.dumps(list(entries.values()),ensure_ascii=False,indent=2)+'\n');temporary.replace(manifest)
                raw.unlink(); print('ready',group,row['id'],round(duration,2),flush=True)
            except Exception as e:
                failures.append({'key':row['key'],'group':group,'native':row['native'],'error':str(e)})
                print('FAILED',group,row['id'],str(e),flush=True)
        print('PACK',group,len(rows),round(time.time()-started,2),'seconds',flush=True)
    (out/'failures.json').write_text(json.dumps(failures,ensure_ascii=False,indent=2)+'\n')
    print('COMPLETE',len(entries),'files',len(failures),'failures',flush=True)
    if failures: raise SystemExit(1)
if __name__=='__main__': main()
