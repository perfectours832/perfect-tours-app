/* Country-reference enrichment. Facts are derived only from existing structured
   catalog fields, not AI-generated claims, forecasts, or travel advisories.
   The reference database has no live validity guarantee. */
(function(root,factory){
  'use strict';
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  if(root)root.DestinationContentEngine=api;
})(typeof globalThis==='object'?globalThis:this,function(){
  'use strict';
  const text=(he,en,sourceId='country-reference')=>Object.freeze({text:{he,en},sourceId});
  // Official, country-independent travel reference pages. Neither service
  // promises that a mission, appointment or warning status exists locally.
  const ISRAELI_MISSIONS='https://www.gov.il/he/departments/dynamiccollectors/israeli-consular-services';
  const ISRAEL_TRAVEL_WARNINGS='https://www.gov.il/he/departments/dynamiccollectors/travel-warnings-nsc';
  const EU_EMERGENCY_SOURCE='https://digital-strategy.ec.europa.eu/en/policies/112';
  // Explicit EU member-state allowlist, NOT the broad European continent.
  // Never imply that 112 is the correct local number in all 252 destinations.
  const EU_112=new Set([
    'AT','BE','BG','HR','CY','CZ','DK','EE','FI','FR','DE','GR','HU','IE',
    'IT','LV','LT','LU','MT','NL','PL','PT','RO','SK','SI','ES','SE'
  ]);
  const source=(id,title,url)=>Object.freeze({id,title,url});

  function enrich(guide,metadata={}){
    if(!guide?.generic||!guide.code) return guide;
    const facts=Array.isArray(guide.facts)?guide.facts.slice():[];
    const tips=Array.isArray(guide.tips)?guide.tips.slice():[];
    const nameHe=guide.names?.he||guide.code;
    const nameEn=guide.names?.en||guide.code;
    const capitalHe=guide.capital?.names?.he;
    const capitalEn=guide.capital?.names?.en;
    if(capitalHe&&capitalEn)facts.push(text(
      'עיר הבירה של '+nameHe+' היא '+capitalHe+'.',
      'The capital of '+nameEn+' is '+capitalEn+'.'));
    const languages=Array.isArray(guide.languages)?guide.languages:[];
    if(languages.length){
      const he=languages.map(x=>x.names?.he).filter(Boolean);
      const en=languages.map(x=>x.names?.en).filter(Boolean);
      if(he.length&&en.length)facts.push(text(
        'השפות המופיעות במאגר עבור '+nameHe+': '+he.join('، ')+'.',
        'Languages listed in the reference for '+nameEn+': '+en.join(', ')+'.'));
      tips.push(text(
        'כדאי לשמור מראש את הביטויים השימושיים בשפה המקומית. בחלק מהיעדים יש יותר משפה אחת.',
        'Keep useful phrases in the destination language handy. Some destinations use multiple languages.'));
    }
    const currency=guide.currency?.code;
    if(typeof currency==='string'&&/^[A-Z]{3}$/.test(currency)){
      facts.push(text('קוד המטבע הרשום עבור '+nameHe+' הוא '+currency+'.',
        'The recorded currency code for '+nameEn+' is '+currency+'.'));
      tips.push(text(
        'בדקו מראש עמלות המרת מטבע, כספומטים ואפשרויות תשלום מקומיות. המטבע שמופיע במדריך הוא נתון ייחוס, לא שער חי.',
        'Check exchange fees, cash access and local payment methods. The listed currency is reference data, not a live exchange rate.'));
    }
    if((metadata.timezoneCount||0)>1){
      tips.push(text(
        'למדינה זו מופיעים מספר אזורי זמן במאגר. בנסיעות בין אזורים חשוב לבדוק את השעה המקומית בכל תחנה.',
        'This country has multiple listed timezone regions. Check local time at each stop on a multi-region journey.'));
    }
    if(Array.isArray(guide.cities)&&guide.cities.length>1){
      tips.push(text(
        'אם משלבים כמה ערים בחופשה, כדאי לוודא מראש זמני נסיעה, מיקום תחנות ודרכי מעבר.',
        'For a multi-city itinerary, confirm transfer times, station locations and travel options in advance.'));
    }
    // Every generic destination gets links to actual public authorities,
    // rather than a Google query which may lead to outdated third parties.
    // Existing curated mission records and any verified future entries survive.
    const sources=Array.isArray(guide.sources)?guide.sources.slice():[];
    const addSource=item=>{
      if(!sources.some(existing=>existing.id===item.id))sources.push(item);
    };
    // Consular missions and outbound-travel warnings are irrelevant as
    // Israel-destination services. Antarctica has no normal tourist mission.
    const overseas=guide.code!=='IL'&&guide.code!=='AQ';
    const missionDirectory={
      name:{he:'איתור נציגות ישראל המטפלת ביעד',en:'Find the Israeli mission responsible for this destination'},
      text:{he:'בחרו מדינה במאגר משרד החוץ. לא בכל יעד יש נציגות מקומית; ייתכן שירות ממדינה אחרת.',
        en:'Choose your destination in the official MFA directory. Some countries are served by a mission based elsewhere.'},
      url:ISRAELI_MISSIONS,sourceId:'israel-missions-directory'
    };
    const embassy=Array.isArray(guide.embassy)?guide.embassy.flatMap(item=>{
      const current=typeof item?.url==='string'?item.url:'';
      const genericSearch=/^https:\/\/www\.google\.com\/search\?/i.test(current);
      return genericSearch?(overseas?[missionDirectory]:[]):[item];
    }):[];
    if(overseas){
      addSource(source('israel-missions-directory','Israel Ministry of Foreign Affairs — Worldwide Israeli Missions',ISRAELI_MISSIONS));
      addSource(source('israel-nsc-travel-warnings','Israel National Security Council — Official Travel Warnings',ISRAEL_TRAVEL_WARNINGS));
      tips.push(text(
        'לפני היציאה ובמהלך הנסיעה כדאי לבדוק אזהרות מסע עדכניות באתר המטה לביטחון לאומי.',
        'Before departure and while travelling, check Israel’s official National Security Council travel warnings.',
        'israel-nsc-travel-warnings'
      ));
      if(!embassy.length)embassy.push(missionDirectory);
    }

    // EU 112 is confirmed by the European Commission in all 27 member states.
    // Do not infer coverage from continent labels, and do not invent numbers
    // for non-EU countries. Georgia's separate curated 112 remains untouched.
    const emergency=Array.isArray(guide.emergency)?guide.emergency.slice():[];
    if(EU_112.has(guide.code)){
      addSource(source('eu-emergency-112','European Commission — 112, the EU Emergency Number',EU_EMERGENCY_SOURCE));
      if(!emergency.some(item=>String(item?.number).replace(/\s/g,'')==='112')){
        emergency.unshift({
          label:{he:'חירום — משטרה, אמבולנס וכיבוי אש',en:'Emergency — police, ambulance and fire'},
          number:'112',sourceId:'eu-emergency-112'
        });
      }
    }
    // Explicitly flag the absence of source-verified local advice. Country
    // reference metadata is not a substitute for official entry requirements.
    return {...guide,facts,tips,embassy,emergency,sources,contentQuality:{
      kind:'structured-reference',sourceId:'country-reference',
      lastVerified:null,requiresLiveVerification:['entry','visa','safety','kosher','opening-hours']
    }};
  }
  function audit(guides,phraseLibrary){
    const list=Array.isArray(guides)?guides:[];
    const missing=[],issues=[],coverage=[];
    for(const g of list){
      const languages=Array.isArray(g.languages)?g.languages:[];
      const code=languages[0]?.code||'';
      const dictionary=Array.isArray(g.phrases)?g.phrases:[];
      const entries=dictionary.length?dictionary:phraseLibrary?.lookup?.(code,g.code)||[];
      const present=entries.filter(x=>typeof x.native==='string'&&x.native.trim()).length;
      const phonetics=entries.filter(x=>typeof x.pronunciationHe==='string'&&x.pronunciationHe.trim()).length;
      const info={country:g.code||'',language:code,phrases:present,hebrewPronunciation:phonetics,hasFacts:Boolean(g.facts?.length),hasTips:Boolean(g.tips?.length)};
      coverage.push(info);
      if(!code)missing.push({country:g.code,reason:'no-language'});
      else if(!present)missing.push({country:g.code,language:code,reason:'no-native-phrases'});
      if(present&&phonetics<present)issues.push({country:g.code,language:code,reason:'hebrew-pronunciation-incomplete',missing:present-phonetics});
      if(!info.hasFacts||!info.hasTips)issues.push({country:g.code,reason:'country-content-incomplete'});
    }
    return {total:list.length,withNativePhrases:coverage.filter(x=>x.phrases>0).length,
      withHebrewPronunciation:coverage.filter(x=>x.hebrewPronunciation>0).length,
      withFacts:coverage.filter(x=>x.hasFacts).length,
      withTips:coverage.filter(x=>x.hasTips).length,
      missing,issues,coverage};
  }
  return Object.freeze({enrich,audit});
});
