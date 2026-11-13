'use strict';

const {test, before, after} = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs/promises');
const {existsSync} = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {chromium} = require('playwright');
const {buildPublicSite} = require('../scripts/build-public-site');
const {structuredTrip, mockScript} = require('./fixtures');
const root = path.resolve(__dirname, '..');
const mime = {'.html':'text/html','.js':'application/javascript','.css':'text/css','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml','.json':'application/json','.webmanifest':'application/manifest+json'};
let temporary, output, server, browser, baseURL;

before(async () => {
  temporary = await fs.mkdtemp(path.join(os.tmpdir(), 'pt-public-browser-'));
  output = path.join(temporary, 'public');
  await buildPublicSite({sourceRoot:root,outputRoot:output});
  server = http.createServer(async (req,res) => {
    const url = new URL(req.url,'http://localhost');
    if (url.pathname === '/.netlify/functions/app-manifest') {
      const {handler} = require('../netlify/functions/app-manifest');
      const result = await handler({httpMethod:req.method,queryStringParameters:Object.fromEntries(url.searchParams)});
      res.writeHead(result.statusCode,result.headers).end(result.body); return;
    }
    const file = path.resolve(output,`.${decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname)}`);
    if (!file.startsWith(`${output}${path.sep}`)) {res.writeHead(403).end();return;}
    try {const bytes=await fs.readFile(file);res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream'}).end(bytes);}
    catch (_) {res.writeHead(404).end('Not published');}
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  baseURL=`http://127.0.0.1:${server.address().port}`;
  const executablePath=process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || (existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined);
  browser=await chromium.launch({executablePath,headless:true,args:['--no-sandbox']});
});

after(async()=>{
  await browser?.close();
  if(server) await new Promise(resolve=>server.close(resolve));
  if(temporary) await fs.rm(temporary,{recursive:true,force:true});
});

async function open(t,{authenticated=false,pathname='/?trip=synthetic-test-token#home'}={}) {
  const context=await browser.newContext({viewport:{width:393,height:851},isMobile:true,hasTouch:true,serviceWorkers:'block'});
  const errors=[],realAPI=[];
  const trip={...structuredClone(structuredTrip),destination:'ספרד — TEST ONLY'};
  await context.route('**/*',route=>{
    const url=new URL(route.request().url());
    if(url.origin===baseURL)return route.continue();
    if(url.hostname==='cdn.jsdelivr.net'&&url.pathname.startsWith('/npm/@supabase/supabase-js@'))return route.fulfill({status:200,contentType:'application/javascript',body:mockScript({authenticated,feedbackEnabled:true,trips:[trip]})});
    if(url.hostname.endsWith('.supabase.co'))realAPI.push(url.pathname);
    if(url.hostname==='images.example.test')return route.fulfill({status:200,contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600"><rect width="800" height="600" fill="#17374a"/></svg>'});
    return route.abort();
  });
  const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));
  t.after(async()=>{try{assert.deepEqual(errors,[]);assert.deepEqual(realAPI,[]);}finally{await context.close();}});
  await page.goto(`${baseURL}${pathname}`);
  await page.locator(authenticated?'#adminPage':'#clientNav').waitFor({state:'visible'});
  return page;
}

test('the built public site preserves the client, inline phrasebook, install manifest and copy deterrence',async t=>{
  const page=await open(t);
  assert.match(await page.locator('#heroTitle').innerText(),/TEST ONLY/);
  assert.equal(await page.locator('#clientPage').getAttribute('data-content-protected'),'true');
  await page.locator('[data-client-tab="destination"]').click();
  await page.locator('.dg-dictionary > summary').click();
  assert.ok(await page.locator('.dg-phrase-native').count()>=13,'The current inline phrase library is published');
  assert.match(await page.locator('.dg-phrases').innerText(),/Hola/);
  await page.locator('[data-client-tab="contact"]').click();
  assert.equal(await page.locator('#installAppBtn').isVisible(),true);
  const manifestURL=new URL(await page.locator('#appManifest').getAttribute('href'),baseURL);
  const result=await page.request.get(manifestURL.href);
  assert.equal(result.status(),200);
  assert.equal((await result.json()).start_url,'/?trip=synthetic-test-token#home');
  await page.locator('#langBtn').click();
  assert.equal(await page.locator('html').getAttribute('dir'),'ltr');
  assert.equal(await page.locator('#installAppBtn').innerText(),'Install the app');
  await page.goto(`${baseURL}/client.html?id=synthetic-test-token#schedule`);
  await page.locator('#client-itinerary').waitFor({state:'visible'});
  assert.equal(new URL(page.url()).searchParams.get('trip'),'synthetic-test-token');
});

test('the built agent interface works while repository files and archives are absent from the public server',async t=>{
  const page=await open(t,{authenticated:true,pathname:'/'});
  assert.equal(await page.locator('#tripList .trip').count(),1);
  await page.locator('[data-tab="tripListCard"]').click();
  await page.locator('#tripList [data-action="edit-trip"]').click();
  await page.locator('#tripEditor').waitFor({state:'visible'});
  await page.waitForFunction(()=>!document.getElementById('tripForm').inert);
  assert.ok(await page.locator('#destination').inputValue());
  for(const item of ['/package.json','/package-lock.json','/AGENTS.md','/docs/AUDIT.md','/test/fixtures.js','/scripts/build-public-site.js','/supabase/migrations/20261106070833_perfect_tours_feedback_v1.sql','/netlify/functions/app-manifest.js','/netlify.toml','/PerfectTours-password-6-clean.zip','/.git/config']){
    assert.equal((await page.request.get(`${baseURL}${item}`)).status(),404,item+' must not be published');
  }
  assert.equal((await page.request.get(`${baseURL}/app.js`)).status(),200,'Browser-delivered code stays readable; this build is not encryption');
});
