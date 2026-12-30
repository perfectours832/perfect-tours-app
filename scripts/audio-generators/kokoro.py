#!/usr/bin/env python3
"""Generate exact corpus phrases with the downloaded Apache-2.0 Kokoro model.

No hosted synthesis, paid provider, cloned voice or customer data is used.
This checks source/text binding and media integrity, not native-speaker quality.
"""
import argparse, hashlib, json, os, subprocess, time
from pathlib import Path
import numpy as np
import onnxruntime as ort
import soundfile as sf
from kokoro_onnx import Kokoro

BASE = Path('/tmp/pt-audio-models/kokoro')
OUT = Path('/tmp/pt-complete-kokoro')
CORPUS = Path('/tmp/pt-audio-generation-corpus.json')
VOICE_MAP = {
 'en-US': ('en-US', 'af_heart', 'en-us'),
 'en-GB': ('en-GB', 'bf_emma', 'en-gb'),
 'fr': ('fr-FR', 'ff_siwis', 'fr-fr'),
 'it': ('it-IT', 'if_sara', 'it'),
 'es-ES': ('es-ES', 'ef_dora', 'es'),
 'es': ('es-ES', 'ef_dora', 'es'),
 'pt': ('pt-BR', 'pf_dora', 'pt-br'),
 'hi': ('hi-IN', 'hf_alpha', 'hi'),
 'ja': ('ja-JP', 'jf_alpha', None),
 'zh': ('zh-CN', 'zf_xiaobei', None),
}

def sha256(p):
 h=hashlib.sha256()
 with open(p,'rb') as f:
  while b:=f.read(1024*1024):h.update(b)
 return h.hexdigest()

def main():
 global BASE, OUT, CORPUS
 parser=argparse.ArgumentParser()
 parser.add_argument('--groups',nargs='+',default=list(VOICE_MAP))
 parser.add_argument('--model-dir',type=Path,default=BASE)
 parser.add_argument('--output-dir',type=Path,default=OUT)
 parser.add_argument('--corpus',type=Path,default=CORPUS)
 parser.add_argument('--threads',type=int,default=2)
 args=parser.parse_args();BASE=args.model_dir;OUT=args.output_dir;CORPUS=args.corpus
 OUT.mkdir(exist_ok=True)
 manifest_file=OUT/'manifest.json'
 previous=json.loads(manifest_file.read_text()) if manifest_file.exists() else []
 entries={x['key']:x for x in previous}
 opts=ort.SessionOptions();opts.intra_op_num_threads=max(1,args.threads);opts.inter_op_num_threads=1
 session=ort.InferenceSession(str(BASE/'kokoro-v1.0.onnx'),sess_options=opts,providers=['CPUExecutionProvider'])
 kokoro=Kokoro.from_session(session,str(BASE/'voices-v1.0.bin'))
 model_hash=sha256(BASE/'kokoro-v1.0.onnx');voices_hash=sha256(BASE/'voices-v1.0.bin')
 corpus=json.loads(CORPUS.read_text())['unique']
 failures=[];g2p={}
 for group in args.groups:
  locale,voice,lang=VOICE_MAP[group]
  rows=[x for x in corpus if x['voiceGroup']==group]
  if group=='ja':
   try:
    # Use the lightweight, real UniDic dictionary instead of a >1GB download.
    import unidic, unidic_lite
    unidic.DICDIR=unidic_lite.DICDIR
    from misaki import ja
    g2p[group]=ja.JAG2P()
   except Exception as e:
    failures.append({'group':group,'error':str(e)});print('G2P unavailable',group,repr(e),flush=True);continue
  elif group=='zh':
   try:
    from misaki import zh
    g2p[group]=zh.ZHG2P(version='1.0')
   except Exception as e:
    failures.append({'group':group,'error':str(e)});print('G2P unavailable',group,repr(e),flush=True);continue
  started=time.time();count=0
  for row in rows:
   filename=row['id'].replace('_','-')+'-'+row['key'][:12]+'.mp3'
   directory=OUT/locale;directory.mkdir(exist_ok=True)
   media=directory/filename;wav=media.with_suffix('.wav')
   if row['key'] in entries and media.exists() and sha256(media)==entries[row['key']]['sha256']:
    count+=1;continue
   try:
    if group in g2p:
     phonemes,_=g2p[group](row['native'])
     if not phonemes or not phonemes.strip():raise ValueError('Empty native-language phonemes')
     samples,rate=kokoro.create(phonemes,voice=voice,speed=1.0,is_phonemes=True)
    else:
     samples,rate=kokoro.create(row['native'],voice=voice,speed=1.0,lang=lang)
    samples=np.asarray(samples);duration=len(samples)/rate;rms=float(np.sqrt(np.mean(samples**2)))
    if not np.isfinite(samples).all() or not 0.18<=duration<=20 or rms<0.001:raise ValueError(f'Invalid media duration={duration} rms={rms}')
    sf.write(wav,samples,rate,subtype='PCM_16')
    subprocess.run(['ffmpeg','-v','error','-y','-i',str(wav),'-ac','1','-ar','24000','-codec:a','libmp3lame','-b:a','80k',str(media)],check=True)
    subprocess.run(['ffmpeg','-v','error','-i',str(media),'-f','null','-'],check=True)
    wav.unlink()
    entries[row['key']]={
     'key':row['key'],'id':row['id'],'native':row['native'],'languageCode':row['languageCode'],
     'locale':locale,'appliesToLocales':row['locales'],'voiceGroup':group,'voice':voice,
     'localPath':str(media),'url':'/assets/audio/'+locale+'/'+filename,
     'sha256':sha256(media),'byteLength':media.stat().st_size,'durationSeconds':duration,'rms':rms,
     'sourceVerified':True,'nativeReview':False,'generated':True,'license':'Apache-2.0',
     'licenseAppliesTo':'model','modelLicense':'Apache-2.0',
     'licenseUrl':'https://www.apache.org/licenses/LICENSE-2.0',
     'sourceUrl':'https://huggingface.co/hexgrad/Kokoro-82M','model':'Kokoro-82M v1.0',
     'modelSha256':model_hash,'voicesSha256':voices_hash,
     'conversionSource':'https://github.com/thewh1teagle/kokoro-onnx',
     'modelDownload':'https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.1/kokoro-v1.0.onnx',
     'attribution':'Kokoro-82M / hexgrad; Kokoro-ONNX / thewh1teagle; generated locally with '+voice,
     'generatedAt':'2026-11-16','bindings':row['bindings'],
     'frontend':'Misaki 0.9.6 JAG2P/cutlet + UniDic-lite 1.0.8' if group=='ja' else 'Misaki 0.9.6 ZHG2P v1.0' if group=='zh' else 'Kokoro-ONNX 0.6.1 native-language eSpeak-NG phonemizer',
     'verification':'Exact source text and permitted model licence; decoded media and nonzero signal. Native pronunciation not independently reviewed.'}
    count+=1
    temporary=manifest_file.with_suffix('.json.tmp')
    temporary.write_text(json.dumps(list(entries.values()),ensure_ascii=False,indent=2)+'\n');temporary.replace(manifest_file)
    print(group,row['id'],round(duration,3),round(rms,4),flush=True)
   except Exception as e:
    failures.append({'group':group,'key':row['key'],'id':row['id'],'native':row['native'],'error':str(e)});print('FAILED',group,row['id'],repr(e),flush=True)
  print('PACK',group,count,'/',len(rows),'seconds',round(time.time()-started,2),flush=True)
 (OUT/'failures.json').write_text(json.dumps(failures,ensure_ascii=False,indent=2)+'\n')
 print('TOTAL',len(entries),'FAILURES',len(failures),flush=True)

if __name__=='__main__':main()
