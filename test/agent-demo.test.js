'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const os = require('node:os');
const vm = require('node:vm');
const {buildAgentDemo, renderDemoHtml} = require('../scripts/build-agent-demo');

test('demo refuses an unknown SDK entry point and isolates the actual agent UI', async () => {
  assert.throws(() => renderDemoHtml('<head></head><body></body>'), /Supabase script not found/);
  const output = await fs.mkdtemp(path.join(os.tmpdir(),'pt-agent-demo-'));
  try {
    await fs.copyFile(path.join(__dirname,'../index.html'),path.join(output,'index.html'));
    const dest = await buildAgentDemo(output);
    const html = await fs.readFile(path.join(dest,'index.html'),'utf8');
    const mock = await fs.readFile(path.join(dest,'mock.js'),'utf8');
    assert.match(html,/id="tripForm"/);
    assert.match(html,/id="saveDraftBtn"/);
    assert.match(html,/id="saveBtn"/);
    assert.match(html,/connect-src 'none'/);
    assert.match(html,/src="\/agent-demo\/mock.js"/);
    assert.doesNotMatch(html,/cdn\.jsdelivr\.net\/npm\/@supabase|src="(?:pwa-entry|auto-offline)\.js"/);
    const window = {};
    const sessionStorage = {getItem:()=>null,setItem(){}};
    const document = {getElementById:()=>({addEventListener(){}}),addEventListener(){}};
    vm.runInNewContext(mock,{window,sessionStorage,document});
    const db = window.supabase.createClient();
    assert.equal((await db.auth.getSession()).data.session.user.id,'test-owner-only');
    const result = await db.from('trips').select('*');
    assert.equal(result.data.length,1);
    assert.equal(result.data[0].client_name,'לקוח לדוגמה');
    assert.equal(result.data[0].documents.length,0);
  } finally { await fs.rm(output,{recursive:true,force:true}); }
});
