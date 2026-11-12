/* Approximate Hebrew-language reading aids for carefully selected common phrases.
   This is editorial phonetic guidance, NOT a native-speaker-certified
   transcription, and not a general transliteration algorithm.
   A row is used only when the exact native spelling still matches the
   source phrase. See docs/dictionary-attribution.md for source references. */
(function(root,factory){
  'use strict';
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  if(root)root.DestinationHebrewPronunciation=api;
})(typeof globalThis==='object'?globalThis:this,function(){
  'use strict';
  const entries={"it":[["hello","ciao","צ׳או"],["good_morning","buon giorno","בּוּאוֹן ג׳וֹרְנוֹ"],["good_evening","buona sera","בּוּאוֹנָה סֶרָה"],["good_night","buona notte","בּוּאוֹנָה נוֹטֶה"],["thank_you","grazie","גְרַאצְיֶה"],["thank_you_very_much","tante grazie","טַאנְטֶה גְרַאצְיֶה"],["please","per favore","פֶּר פַבוֹרֶה"],["excuse_me","scusi","סְקוּזִי"],["goodbye","arrivederci","אַרִיוֶדֶרְצ׳ִי"],["yes","sì","סִי"],["no","no","נוֹ"],["how_much","quanto costa?","קוּאַנְטוֹ קוֹסְטָה"],["where_is_the_toilet","dov'è il bagno?","דוֹבֶה אִיל בַּאנְיוֹ"]],"fr":[["hello","bonjour","בּוֹנְז׳וּר"],["good_morning","bonjour","בּוֹנְז׳וּר"],["good_evening","bonsoir","בּוֹנְסוּאַר"],["good_night","bonne nuit","בּוֹן נְוִי"],["thank_you","merci","מֶרְסִי"],["thank_you_very_much","merci beaucoup","מֶרְסִי בּוֹקוּ"],["please","s'il vous plaît","סִיל ווּ פְּלֶה"],["excuse_me","pardon","פַּרְדוֹן"],["goodbye","au revoir","אוֹ רְבוּאַר"],["yes","oui","וִי"],["no","non","נוֹן"],["how_much","c'est combien","סֶה קוֹמְבְּיַן"],["where_is_the_toilet","où sont les toilettes?","אוּ סוֹן לֶה טְוַאלֶט"]],"ar":[["hello","السلام عليكم","אַס־סַלַאם עֲלֵיכּוּם"],["good_morning","صباح الخير","סַבַּאח אַל־חַ׳יְר"],["good_evening","مساء الخير","מַסַאא אַל־חַ׳יְר"],["good_night","تصبح على خير","תֻסְבִּח עַלַא חַ׳יְר"],["thank_you","شكرا","שֻכְּרַן"],["thank_you_very_much","شكرا جزيلا","שֻכְּרַן גַ׳זִילַן"],["please","من فضلك","מִן פַדְלִכּ"],["excuse_me","اعذرني","אִעְדִ׳רְנִי"],["goodbye","مع السلامة","מַעַ א־סַלַאמַה"],["yes","نعم","נַעַם"],["no","لا","לַא"],["how_much","بكم","בִּכַּם"],["where_is_the_toilet","أين المرحاض؟","אַיְן אַל־מִרְחַאד׳"]]};
  const byLanguage=Object.create(null);
  for(const [language,rows] of Object.entries(entries)){
    const index=new Map();
    for(const [id,native,he] of rows)index.set(id,Object.freeze({native,he}));
    byLanguage[language]=index;
  }
  const norm=value=>typeof value==='string'?value.normalize('NFC').trim().toLowerCase():'';
  function get(language,id,native){
    const item=byLanguage[language]?.get(id);
    return item && norm(native)===norm(item.native)?item.he:'';
  }
  function coverage(){return Object.freeze(Object.fromEntries(
    Object.entries(entries).map(([language,rows])=>[language,rows.length])
  ));}
  return Object.freeze({get,coverage});
});
