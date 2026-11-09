'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
test('visible admin version agrees with production release manifest',()=>{
  const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
  const manifest=JSON.parse(fs.readFileSync(path.join(root,'release.json'),'utf8'));
  assert.match(manifest.release,/^\d{4}\.\d{2}\.\d{2}\.\d+$/);
  assert.ok(html.includes('name="perfect-tours-release" content="'+manifest.release+'"'));
  assert.ok(html.includes('<bdi dir="ltr">'+manifest.release+'</bdi>'));
  assert.ok(html.includes('href="./release.json"'));
});
