'use strict';

const fs = require('node:fs/promises');
const path = require('node:path');
const {mockScript} = require('../test/fixtures');

const demoTrip = {
  id: 'demo-trip-italy', public_id: 'demo-italy', client_name: 'לקוח לדוגמה',
  destination: 'איטליה', start_date: '2027-01-04', end_date: '2027-01-06',
  booking_number: '', client_phone: '', language: 'he', status: 'active',
  hotel_name: 'מלון לדוגמה ברומא', welcome_message: 'ברוכים הבאים לחופשה לדוגמה!',
  created_at: '2026-12-30T12:00:00.000Z', updated_at: '2026-12-30T12:00:00.000Z',
  itinerary: [
    {day_id:'demo-day-1',day:'יום 1',day_date:'2027-01-04',activity_id:'demo-a-1',time:'10:00',title:'סיור במרכז רומא',description:'היכרות עם העיר העתיקה',duration_minutes:120,address:'Rome, Italy'},
    {day_id:'demo-day-1',day:'יום 1',day_date:'2027-01-04',activity_id:'demo-a-2',time:'14:00',title:'פיאצה נבונה',description:'טיול עצמאי בכיכר',duration_minutes:60},
    {day_id:'demo-day-2',day:'יום 2',day_date:'2027-01-05',activity_id:'demo-a-3',time:'09:30',title:'הקולוסיאום',description:'ביקור לדוגמה, ללא הזמנה אמיתית',duration_minutes:120},
    {kind:'day',day_id:'demo-day-3',day:'יום 3',day_date:'2027-01-06'}
  ],
  documents:[]
};
const demoSettings = {business_name:'Perfect Tours · סביבת התנסות',contact_phone:'0000000000',whatsapp_phone:'0000000000',email:'demo@example.test',website:'',primary_color:'#12374b',default_welcome:''};

function renderDemoHtml(index) {
  const sdk = /<script src="https:\/\/cdn\.jsdelivr\.net\/npm\/@supabase\/supabase-js@[^"]+"><\/script>/;
  if (!sdk.test(index)) throw new Error('Supabase script not found; refusing to generate a potentially live demo');
  const html = index.replace(sdk,'<script src="/agent-demo/mock.js"></script>')
    .replace(/<script src="(?:pwa-manifest|pwa-entry|pwa-install|auto-offline)\.js"><\/script>/g,'')
    .replace(/<link id="appManifest"[^>]*\/>/,'')
    .replace('<head>', '<head><base href="/"><meta http-equiv="Content-Security-Policy" content="default-src \'self\'; script-src \'self\'; style-src \'self\' \'unsafe-inline\'; img-src \'self\' data: blob:; media-src \'self\' blob:; connect-src \'none\'; object-src \'none\'; form-action \'none\'; base-uri \'self\'">')
    .replace('<body>', '<body><aside style="padding:10px 16px;background:#fff3cd;color:#513c00;text-align:center;position:relative;z-index:20" role="note">סביבת התנסות בלבד · הנתונים נשמרים בלשונית זו ולא נשלחים לשרת. אין להזין פרטי לקוחות אמיתיים. <a href="/agent-demo/">חזרה לסוכן</a> · <button id="demoReset" type="button">איפוס דוגמה</button></aside><style>#logoutBtn,[data-action="copy-trip"],#tripList a[href^="https://wa.me/"]{display:none!important}</style>');
  if (html.includes('cdn.jsdelivr.net/npm/@supabase/') || !html.includes('/agent-demo/mock.js')) throw new Error('Demo isolation check failed');
  return html;
}

async function buildAgentDemo(outputRoot) {
  const index = await fs.readFile(path.join(outputRoot,'index.html'),'utf8');
  const dest = path.join(outputRoot,'agent-demo');
  const html = renderDemoHtml(index);
  const mock = mockScript({authenticated:true,draftEnabled:true,feedbackEnabled:true,trips:[demoTrip],settings:demoSettings});
  const guards = [
    'document.getElementById("demoReset").addEventListener("click", () => { if (confirm("לאפס את נתוני ההתנסות?")) { sessionStorage.removeItem("pt-feedback-synthetic-db"); location.replace("/agent-demo/"); } });',
    'document.addEventListener("click", event => { const link = event.target.closest("a[href]"); if (!link) return; const url = new URL(link.href, location.href); if (url.origin !== location.origin) { event.preventDefault(); alert("קישור חיצוני אינו פעיל בסביבת ההתנסות."); } else if (url.pathname === "/agent-demo/" && url.searchParams.has("trip")) { event.preventDefault(); location.assign(url.href); } }, true);'
  ].join('\n');
  await fs.mkdir(dest,{recursive:true});
  await fs.writeFile(path.join(dest,'index.html'),html);
  await fs.writeFile(path.join(dest,'mock.js'),mock+'\n'+guards+'\n');
  return dest;
}
module.exports = {buildAgentDemo,renderDemoHtml};
