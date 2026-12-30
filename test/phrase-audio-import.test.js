'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const {importRecordings} = require('../scripts/import-phrase-audio');
const root = path.resolve(__dirname, '..');
const digest = bytes => crypto.createHash('sha256').update(bytes).digest('hex');

async function fixture(t) {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'pt-audio-import-test-'));
  t.after(() => fs.rm(dir, {recursive:true, force:true}));
  const sourceRoot = path.join(dir, 'repo');
  await fs.mkdir(path.join(sourceRoot, 'docs'), {recursive:true});
  const bytes = await fs.readFile(path.join(root, 'assets/audio/ka-GE/no.wav'));
  const key = digest(Buffer.from('SYNTHETIC CORPUS TEST ONLY'));
  const corpusFile = path.join(dir, 'corpus.json');
  await fs.writeFile(corpusFile, JSON.stringify({base:'TEST ONLY',unique:[{key,id:'no',native:'არა',languageCode:'ka',locales:['ka-GE']}]}));
  async function manifest(provider, content=bytes, extra={}) {
    const localPath = path.join(dir, provider+'.wav');
    await fs.writeFile(localPath, content);
    const entry = {key,id:'no',native:'არა',languageCode:'ka',locale:'ka-GE',
      url:'/assets/audio/ka-GE/no.wav',localPath,byteLength:content.length,sha256:digest(content),
      durationSeconds:.885,rms:.08,generated:true,sourceVerified:true,nativeReview:false,
      license:'MIT',licenseUrl:'https://example.test/TEST-ONLY-licence',
      sourceUrl:'https://example.test/TEST-ONLY-source',attribution:'TEST ONLY model provenance',appliesToLocales:['ka-GE'],...extra};
    const filename=path.join(dir,provider+'.json');await fs.writeFile(filename,JSON.stringify([entry]));
    return {entry,filename};
  }
  const options={sourceRoot,corpusFile,verifyMedia:false};
  const catalog=async()=>JSON.parse((await fs.readFile(path.join(sourceRoot,'docs/phrase-audio-generated-sources.json'),'utf8'))).entries;
  return {dir,sourceRoot,bytes,manifest,options,catalog};
}

test('imported audio is content-addressed, repeatable and retains exact corpus/provenance',async t=>{
  const f=await fixture(t), first=await f.manifest('piper');
  const options={...f.options,manifests:['piper='+first.filename]};
  const a=await importRecordings(options), records=await f.catalog();
  assert.equal(a.recordings,1);
  assert.match(records[0].url,new RegExp(first.entry.sha256.slice(0,8)+'\\.wav$'));
  assert.equal(records[0].native,'არა');
  assert.equal(records[0].localPath,undefined,'Private workspace paths are not published in provenance');
  assert.deepEqual(await fs.readFile(path.join(f.sourceRoot,records[0].url.slice(1))),f.bytes);
  const before=await fs.readFile(path.join(f.sourceRoot,'destination-recordings-generated.js'),'utf8');
  await importRecordings(options);
  assert.equal(await fs.readFile(path.join(f.sourceRoot,'destination-recordings-generated.js'),'utf8'),before);
});

test('a higher-priority replacement retires only unchanged assets owned by the prior generated catalogue',async t=>{
  const f=await fixture(t), a=await f.manifest('piper');
  await importRecordings({...f.options,manifests:['piper='+a.filename]});
  const [old]=await f.catalog();
  const unknown=path.join(f.sourceRoot,'assets/audio/ka-GE/owner-file.wav');await fs.writeFile(unknown,'OWNER FILE TEST ONLY');
  // A changed encoding of the same test phrase; no synthesis or new speech claim.
  const variant=Buffer.from(f.bytes);variant[variant.length-1]^=1;
  const b=await f.manifest('silero',variant);
  await importRecordings({...f.options,manifests:['silero='+b.filename]});
  const [current]=await f.catalog();
  assert.equal(current.provider,'silero');assert.notEqual(current.url,old.url);
  await assert.rejects(fs.stat(path.join(f.sourceRoot,old.url.slice(1))),{code:'ENOENT'});
  assert.equal(await fs.readFile(unknown,'utf8'),'OWNER FILE TEST ONLY');
});

test('edited native text or corrupt input cannot alter the accepted catalogue',async t=>{
  const f=await fixture(t), a=await f.manifest('piper');
  await importRecordings({...f.options,manifests:['piper='+a.filename]});
  const filename=path.join(f.sourceRoot,'destination-recordings-generated.js'), before=await fs.readFile(filename,'utf8');
  const b=await f.manifest('silero',f.bytes,{native:'different text TEST ONLY'});
  await assert.rejects(importRecordings({...f.options,manifests:['silero='+b.filename]}),/does not match/);
  assert.equal(await fs.readFile(filename,'utf8'),before);
  const c=await f.manifest('silero',f.bytes,{sha256:'0'.repeat(64)});
  await assert.rejects(importRecordings({...f.options,manifests:['silero='+c.filename]}),/checksum/);
  assert.equal(await fs.readFile(filename,'utf8'),before);
  const bad=await f.manifest('piper',f.bytes,{modelKey:'el_GR-rapunzelina-medium',modelSha256:'3ca9fb3092215ee92edfc019b43feb0115ff4dfe638eb34474833ab1de840952'});
  await assert.rejects(importRecordings({...f.options,manifests:['piper='+bad.filename]}),/Quarantined speech model/);
  assert.equal(await fs.readFile(filename,'utf8'),before,'A known content failure cannot replace accepted recordings');
  const held=await f.manifest('silero',f.bytes,{contentReviewStatus:'withheld'});
  await assert.rejects(importRecordings({...f.options,manifests:['silero='+held.filename]}),/Unaccepted audio content review status/);
  assert.equal(await fs.readFile(filename,'utf8'),before,'Review-only candidates cannot replace accepted recordings');
});
