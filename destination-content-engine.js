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
    // Explicitly flag the absence of source-verified local advice. Country
    // reference metadata is not a substitute for official entry requirements.
    return {...guide,facts,tips,contentQuality:{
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
