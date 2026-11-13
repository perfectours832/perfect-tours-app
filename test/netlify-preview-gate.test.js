'use strict';
// Enforce Netlify's actual ignore-shell exit semantics, not just the config text.
// The cost gate is on DEPLOY type; preview serving may incur ordinary usage credits.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {spawnSync}=require('node:child_process');

const projectRoot=path.resolve(__dirname,'..');
const toml=fs.readFileSync(path.join(projectRoot,'netlify.toml'),'utf8');

function readTomlString(name){
  const lines=toml.split(/\r?\n/);
  const line=lines.find(x=>x.trimStart().startsWith(name+' = '));
  assert.ok(line,'Missing Netlify '+name+' config');
  return JSON.parse(line.slice(line.indexOf('=')+1).trim());
}
function checkIgnore(context){
  const result=spawnSync('bash',['-c',readTomlString('ignore')],{
    env:{...process.env,CONTEXT:context},encoding:'utf8',timeout:5000
  });
  assert.ifError(result.error);
  assert.equal(result.signal,null,context+' shell did not exit normally');
  return result.status;
}

test('Netlify serves only deploy-preview and skips all production/branch builds',()=>{
  assert.equal(checkIgnore('deploy-preview'),1,'exit 1 means allow the zero-deploy-credit Preview');
  for(const context of ['production','branch-deploy','dev','preview-server','']){
    assert.equal(checkIgnore(context),0,context+' must NOT build');
  }
});

test('Netlify publishes only the curated runtime dist directory, never repository root',()=>{
  assert.equal(readTomlString('publish'),'dist');
  assert.equal(readTomlString('command'),'npm run build');
  const pkg=JSON.parse(fs.readFileSync(path.join(projectRoot,'package.json'),'utf8'));
  assert.equal(pkg.scripts.build,'node scripts/build-public-site.js');
  const builder=fs.readFileSync(path.join(projectRoot,'scripts/build-public-site.js'),'utf8');
  assert.match(builder,/FORBIDDEN_DIRECTORIES/);
  assert.match(builder,/SENSITIVE_ROOT_FILES/);
  assert.match(builder,/Public dependencies must not be symbolic links/);
});

test('CI catches accidental removal of the owner-approved production budget lock',()=>{
  assert.match(toml,/production.*skip|production.*block|Production.*skip/i);
  assert.match(toml,/15 production credits/);
  assert.match(toml,/0 DEPLOY credits/);
  assert.match(toml,/Do not enable production/);
});
