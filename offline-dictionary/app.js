/* Public phrasebook only: never reads trip URLs, authentication or customer data. */
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const words = {
    he: {eyebrow:'המילון שלכם, גם ללא אינטרנט',title:'מדברים מקומית',select:'מילון שנשמר במכשיר',
      empty:'עדיין לא נשמר כאן מילון. פתחו את היעד באפליקציה עם אינטרנט כדי לשמור את המילון והשמע אוטומטית.',
      ready:(n,total)=>n===total?`${n} מתוך ${total} ביטויים מוכנים להשמעה ללא אינטרנט.`:`${n} מתוך ${total} ביטויים עם הקלטה שמורה לאופליין. יתר הביטויים מוצגים לקריאה.`,
      incomplete:'חלק מקובצי המילון חסרים. הורידו אותו שוב באפליקציה כשיש אינטרנט.',
      noAudio:'אין הקלטה שמורה',error:'לא הצלחנו להשמיע את הביטוי. נסו שוב.',playing:'משמיע…',
      phonetic:'תעתיק עברי טרם זמין',missing:'התרגום עדיין אינו זמין',credits:'מקורות ההקלטות ורישיונות',
      privacy:'כאן נשמר רק מילון ציבורי. פרטי החופשה והמסמכים אינם נשמרים במילון.',back:'חזרה לאפליקציה',
      source:'מקור ההקלטה',license:'רישיון',speak:meaning=>`השמעת ${meaning}`,stop:'עצירת ההשמעה'},
    en: {eyebrow:'Your phrasebook, even without internet',title:'Speak like a local',select:'Dictionary saved on this device',
      empty:'No dictionary is saved yet. Open your destination in the app while online to save its dictionary and audio automatically.',
      ready:(n,total)=>n===total?`${n} of ${total} phrases are ready to play without internet.`:`${n} of ${total} phrases have a saved offline recording. The other phrases are available to read.`,
      incomplete:'Some dictionary files are missing. Download it again in the app while online.',
      noAudio:'No saved recording',error:'The phrase could not be played. Please try again.',playing:'Playing…',
      phonetic:'Hebrew pronunciation not available',missing:'Translation not available yet',credits:'Recording sources and licences',
      privacy:'Only a public dictionary is saved here. Holiday details and documents are not stored in this dictionary.',back:'Back to the app',
      source:'Recording source',license:'Licence',speak:meaning=>`Listen to ${meaning}`,stop:'Stop playback'}
  };
  const meanings = {
    hello:['שלום','Hello'],good_morning:['בוקר טוב','Good morning'],good_evening:['ערב טוב','Good evening'],
    good_night:['לילה טוב','Good night'],thank_you:['תודה','Thank you'],thank_you_very_much:['תודה רבה','Thank you very much'],
    please:['בבקשה','Please'],excuse_me:['סליחה','Excuse me'],goodbye:['להתראות','Goodbye'],yes:['כן','Yes'],no:['לא','No'],
    how_much:['כמה זה עולה?','How much does it cost?'],where_is_the_toilet:['איפה השירותים?','Where is the toilet?']
  };
  const speaker = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4V5Zm4 3a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  let language = 'he', saved = [], controller = null, current = null, renderRun = 0;
  try { if (localStorage.getItem('perfect-tours-offline-ui-language') === 'en') language = 'en'; } catch (_) {}
  function rememberSelection() {
    try {
      const key = $('selection').value;
      if (/^[A-Z]{2}:[a-z]{2,3}(?:-[a-z0-9]{2,8})*$/i.test(key)) localStorage.setItem('perfect-tours-offline-selection', key);
      localStorage.setItem('perfect-tours-offline-ui-language', language);
    } catch (_) {}
  }
  const text = (tag, value, className) => { const el=document.createElement(tag);el.textContent=value;if(className)el.className=className;return el; };
  function rows(guide, code) {
    if (guide.languages[0]?.code === code && guide.phrases?.length) return guide.phrases;
    const native=new Map(DestinationPhraseLibrary.lookup(code,guide.code).map(item=>[item.id,item]));
    return DestinationPhraseLibrary.ids.map(id=>{
      const meaning = meanings[id] || ['',''];
      return {...native.get(id),id,he:meaning[0],en:meaning[1],languageCode:code};
    });
  }
  function choices(pack) {
    const guide=DestinationCatalog.get(pack.countryCode), selected=guide?.languages?.find(item=>item.code===pack.languageCode);
    if (!guide || !selected) return null;
    const locale = selected.locale;
    let allowedVoiceLocales;
    if (pack.countryCode==='ES' && selected.code==='es') allowedVoiceLocales=['es-ES'];
    if (selected.code==='ar') allowedVoiceLocales=({'ar-EG':['ar-EG'],'ar-LEV':['ar-IL','ar-JO','ar-LB','ar-PS','ar-SY'],'ar-MA':['ar-MA']})[DestinationPhraseLibrary.variant('ar',guide.code)];
    if (['HK','MO'].includes(guide.code)) {
      if (selected.code==='yue') allowedVoiceLocales=['yue','yue-HK','yue-MO','zh-HK','zh-MO'];
      if (selected.code==='zh') allowedVoiceLocales=['zh-CN','zh-TW','zh-SG'];
    }
    return {guide,selected,options:{countryCode:guide.code,languageCode:selected.code,locale,allowedVoiceLocales,phrases:rows(guide,selected.code)}};
  }
  function updateWords() {
    const w=words[language];document.documentElement.lang=language;document.documentElement.dir=language==='he'?'rtl':'ltr';
    $('language').textContent=language==='he'?'English':'עברית';
    $('eyebrow').textContent=w.eyebrow;$('title').textContent=w.title;$('selection-label').textContent=w.select;
    $('credits-title').textContent=w.credits;$('privacy').textContent=w.privacy;$('return').textContent=w.back;
    $('dictionary').setAttribute('aria-label',w.title);
  }
  async function render() {
    const run=++renderRun,w=words[language];controller?.destroy();controller=null;current=null;
    updateWords();$('dictionary').replaceChildren();$('credits-content').replaceChildren();$('credits').hidden=true;
    const pack=saved.find(item=>`${item.countryCode}:${item.languageCode}`===$('selection').value);
    const choice=pack&&choices(pack);
    if (!choice) { $('status').textContent='';$('dictionary').append(text('p',w.empty,'empty'));return; }
    const status=await DestinationAudioPacks.status(choice.options,{forPlayback:true}).catch(()=>null);
    if(run!==renderRun)return;
    $('status').textContent=status?.ready?w.ready(status.downloaded,status.total):w.incomplete;
    if(!status?.ready)return;
    const recorded=DestinationRecordings.listForPhrases(choice.options.phrases,choice.options);
    const otherVoices=[...new Set(recorded.filter(item=>item.locale?.toLowerCase()!==choice.options.locale?.toLowerCase()).map(item=>{
      try{return new Intl.DisplayNames([language],{type:'language'}).of(item.locale);}catch(_){return '';}
    }).filter(Boolean))];
    if(otherVoices.length)$('dictionary').append(text('p',(language==='he'?'קול ההקלטות: ':'Recording voice: ')+otherVoices.join(' · '),'voice-variant'));
    controller=DestinationRecordedSpeech.create({...choice.options,onChange:state=>{
      if(run!==renderRun)return;
      $('status').textContent=state.phase==='error'?w.error:state.busy?w.playing:w.ready(status.downloaded,status.total);
      for(const button of $('dictionary').querySelectorAll('button'))button.setAttribute('aria-pressed',String(state.busy&&button.dataset.phrase===current));
    }});
    const list=document.createElement('ul');list.className='phrase-list';
    for(const [index,phrase] of choice.options.phrases.entries()) {
      const li=document.createElement('li');li.className='dg-phrase';const row=document.createElement('div');row.className='dg-phrase-layout';row.dir='rtl';
      const meaning=document.createElement('div');meaning.className='dg-phrase-meaning';
      const label=language==='he'?phrase.he:phrase.en||phrase.he;
      const heading=text('strong',label);heading.lang=language;heading.dir=language==='he'?'rtl':'ltr';meaning.append(heading);
      const pronunciation=text('p',phrase.pronunciationHe||w.phonetic,'dg-phrase-phonetic');pronunciation.lang=phrase.pronunciationHe?'he':language;pronunciation.dir=phrase.pronunciationHe||language==='he'?'rtl':'ltr';meaning.append(pronunciation);
      const local=document.createElement('div');local.className='dg-phrase-local';const audio=document.createElement('div');audio.className='dg-phrase-audio';
      // Offline promises are limited to downloaded recordings, not device TTS.
      if(DestinationRecordings.find(phrase,choice.options)) {
        const button=document.createElement('button');button.type='button';button.className='dg-speak';button.dataset.phrase=String(index);button.dataset.offlineSpeak=phrase.id||String(index);button.innerHTML=speaker;button.setAttribute('aria-label',w.speak(label));button.setAttribute('aria-pressed','false');
        button.addEventListener('click',async()=>{
          if(current===String(index)&&controller.busy){controller.stop();current=null;return;}
          current=String(index);const result=await controller.speak(phrase);
          if(run===renderRun&&!result?.ok&&result?.reason!=='cancelled')$('status').textContent=w.error;
        });audio.append(button);
      }else audio.append(text('span',w.noAudio,'no-audio'));
      local.append(audio);const native=text('p',phrase.native||w.missing,'dg-phrase-native');native.lang=choice.selected.code;native.dir='auto';local.append(native);row.append(meaning,local);li.append(row);list.append(li);
    }
    $('dictionary').append(list);
    for(const clip of recorded) {
      const item=document.createElement('p');item.append(text('strong',clip.native+' · '));
      const links=[];
      if(/^https:\/\//.test(clip.attributionUrl)) links.push([clip.attribution,clip.attributionUrl]);
      else item.append(document.createTextNode(clip.attribution+' · '));
      links.push([w.source,clip.sourceUrl],[clip.generated?(language==='he'?'רישיון המודל':'Model licence'):clip.license,clip.licenseUrl]);
      if(clip.datasetSourceUrl) links.push([language==='he'?'מקור הקול':'Voice dataset',clip.datasetSourceUrl],
        [language==='he'?'רישיון מאגר הקול':'Voice dataset licence',clip.datasetLicenseUrl]);
      for(const [label,url] of links) {
        if(!/^https:\/\//.test(url))continue;
        const link=text('a',label);link.href=url;link.target='_blank';link.rel='noopener noreferrer';link.referrerPolicy='no-referrer';item.append(link,document.createTextNode(' · '));
      }
      $('credits-content').append(item);
    }
    const credit=text('p',language==='he'?'מאגר התרגומים המשותף: MethodoxTech / Multilingualism, ‏CC BY-SA 4.0. עזרי הקריאה בעברית מקורבים.':'Shared translation library: MethodoxTech / Multilingualism, CC BY-SA 4.0. Hebrew reading aids are approximate.');
    for(const [label,url] of [[language==='he'?'מקור נתוני המילון':'Dictionary data source','https://github.com/MethodoxTech/Multilingualism'],['CC BY-SA 4.0','https://creativecommons.org/licenses/by-sa/4.0/']]){
      const link=text('a',label);link.href=url;link.target='_blank';link.rel='noopener noreferrer';link.referrerPolicy='no-referrer';credit.append(document.createTextNode(' · '),link);
    }
    $('credits-content').append(credit);$('credits').hidden=false;
  }
  async function load() {
    updateWords();saved=await DestinationAudioPacks.list().catch(()=>[]);saved=saved.filter(pack=>choices(pack));
    $('selection').replaceChildren();for(const pack of saved){const {guide,selected}=choices(pack);const option=document.createElement('option');option.value=`${pack.countryCode}:${pack.languageCode}`;option.textContent=`${guide.names[language]} · ${selected.names[language]}`;$('selection').append(option);}
    try { const preferred=localStorage.getItem('perfect-tours-offline-selection');if([...$('selection').options].some(option=>option.value===preferred))$('selection').value=preferred; } catch (_) {}
    $('selection').hidden=!saved.length;$('selection-label').hidden=!saved.length;await render();
  }
  $('selection').addEventListener('change',()=>{rememberSelection();void render();});
  $('language').addEventListener('click',()=>{language=language==='he'?'en':'he';rememberSelection();void load();});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)controller?.stop();});
  window.addEventListener('pagehide',()=>controller?.destroy());
  window.addEventListener('pageshow',event=>{if(event.persisted)render();});
  if('serviceWorker'in navigator)navigator.serviceWorker.register('/offline-dictionary/sw.js',{scope:'/offline-dictionary/'}).catch(()=>{});
  load();
})();
