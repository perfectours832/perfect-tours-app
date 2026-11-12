/* Approximate Hebrew-language reading aids for carefully selected common phrases.
   This is editorial phonetic guidance, NOT a native-speaker-certified
   transcription, and not a general transliteration algorithm.
   English approximates common international English speech; Spanish follows
   widespread Latin-American seseo, not Castilian distinción. Dutch and German
   reading aids are approximations. Dialects and native verification remain pending.
   A row is used only when the exact native spelling still matches the
   source phrase. See docs/dictionary-attribution.md for source references. */
(function(root,factory){
  'use strict';
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  if(root)root.DestinationHebrewPronunciation=api;
})(typeof globalThis==='object'?globalThis:this,function(){
  'use strict';
  const entries={"it":[["hello","ciao","צ׳או"],["good_morning","buon giorno","בּוּאוֹן ג׳וֹרְנוֹ"],["good_evening","buona sera","בּוּאוֹנָה סֶרָה"],["good_night","buona notte","בּוּאוֹנָה נוֹטֶה"],["thank_you","grazie","גְרַאצְיֶה"],["thank_you_very_much","tante grazie","טַאנְטֶה גְרַאצְיֶה"],["please","per favore","פֶּר פַבוֹרֶה"],["excuse_me","scusi","סְקוּזִי"],["goodbye","arrivederci","אַרִיוֶדֶרְצ׳ִי"],["yes","sì","סִי"],["no","no","נוֹ"],["how_much","quanto costa?","קוּאַנְטוֹ קוֹסְטָה"],["where_is_the_toilet","dov'è il bagno?","דוֹבֶה אִיל בַּאנְיוֹ"]],"fr":[["hello","bonjour","בּוֹנְז׳וּר"],["good_morning","bonjour","בּוֹנְז׳וּר"],["good_evening","bonsoir","בּוֹנְסוּאַר"],["good_night","bonne nuit","בּוֹן נְוִי"],["thank_you","merci","מֶרְסִי"],["thank_you_very_much","merci beaucoup","מֶרְסִי בּוֹקוּ"],["please","s'il vous plaît","סִיל ווּ פְּלֶה"],["excuse_me","pardon","פַּרְדוֹן"],["goodbye","au revoir","אוֹ רְבוּאַר"],["yes","oui","וִי"],["no","non","נוֹן"],["how_much","c'est combien","סֶה קוֹמְבְּיַן"],["where_is_the_toilet","où sont les toilettes?","אוּ סוֹן לֶה טְוַאלֶט"]],"ar":[["hello","السلام عليكم","אַס־סַלַאם עֲלֵיכּוּם"],["good_morning","صباح الخير","סַבַּאח אַל־חַ׳יְר"],["good_evening","مساء الخير","מַסַאא אַל־חַ׳יְר"],["good_night","تصبح على خير","תֻסְבִּח עַלַא חַ׳יְר"],["thank_you","شكرا","שֻכְּרַן"],["thank_you_very_much","شكرا جزيلا","שֻכְּרַן גַ׳זִילַן"],["please","من فضلك","מִן פַדְלִכּ"],["excuse_me","اعذرني","אִעְדִ׳רְנִי"],["goodbye","مع السلامة","מַעַ א־סַלַאמַה"],["yes","نعم","נַעַם"],["no","لا","לַא"],["how_much","بكم","בִּכַּם"],["where_is_the_toilet","أين المرحاض؟","אַיְן אַל־מִרְחַאד׳"]],"en":[["hello","Hello","הֶלוֹ"],["good_morning","Good morning","גוּד מוֹרְנִינְג"],["good_evening","Good evening","גוּד אִיבְנִינְג"],["good_night","Good night","גוּד נַיְט"],["thank_you","Thank you","תַ׳נְק יוּ"],["thank_you_very_much","Thank you very much","תַ׳נְק יוּ וֶרִי מַאץ׳"],["please","Please","פְּלִיז"],["excuse_me","Excuse me","אִקְסְקְיוּז מִי"],["goodbye","Goodbye","גוּדְבַּיי"],["yes","Yes","יֶס"],["no","No","נוֹ"],["how_much","How much does it cost?","הַאוּ מַאץ׳ דַז אִיט קוֹסְט"],["where_is_the_toilet","Where is the toilet?","וֶור אִיז דֶה טוֹיְלֶט"]],"es":[["hello","hola","אוֹלָה"],["good_morning","buenos días","בּוּאֶנוֹס דִיאַס"],["good_evening","buenas tardes","בּוּאֶנַס טַרְדֶס"],["good_night","buenas noches","בּוּאֶנַס נוֹצ׳ֶס"],["thank_you","gracias","גְרַסְיָאס"],["thank_you_very_much","muchas gracias","מוּצ׳ַאס גְרַסְיָאס"],["please","por favor","פּוֹר פַבוֹר"],["excuse_me","perdón","פֶּרְדוֹן"],["goodbye","adiós","אַדְיוֹס"],["yes","sí","סִי"],["no","no","נוֹ"],["how_much","¿cuánto cuesta?","קוּאַנְטוֹ קוּאֶסְטָה"],["where_is_the_toilet","¿dónde está el baño?","דוֹנְדֶה אֶסְטָה אֶל בַּנְיוֹ"]],"de":[["hello","hallo","הַאלוֹ"],["good_morning","guten Morgen","גוּטֶן מוֹרְגֶן"],["good_evening","guten Abend","גוּטֶן אַבֶּנְט"],["good_night","gute Nacht","גוּטֶה נַאכְט"],["thank_you","danke","דַאנְקֶה"],["thank_you_very_much","danke schön","דַאנְקֶה שֶן"],["please","bitte","בִּיטֶה"],["excuse_me","Entschuldigung","אֶנְטְשוּלְדִיגוּנְג"],["goodbye","auf Wiedersehen","אַאוּף וִידֶרְזֵיין"],["yes","ja","יַא"],["no","nein","נַיין"],["how_much","wie viel kostet das?","וִי פִיל קוֹסְטֶט דַאס"],["where_is_the_toilet","wo ist die Toilette?","ווֹ אִיסְט דִי טוֹאַלֶטֶה"]],"nl":[["hello","hallo","הַאלוֹ"],["good_morning","goedemorgen","חוּדֶמוֹרְחֶן"],["good_evening","goedenavond","חוּדֶנְאָבוֹנְט"],["good_night","welterusten","וֶולְטֶרוּסְטֶן"],["thank_you","dank je","דַאנְק יֶה"],["thank_you_very_much","dank u wel","דַאנְק אוּ וֶול"],["please","alstublieft","אַלְסְטוּבְּלִיפְט"],["excuse_me","pardon","פַּרְדוֹן"],["goodbye","tot ziens","טוֹט זִינְס"],["yes","ja","יַא"],["no","nee","נֵיי"],["how_much","hoeveel kost het?","חוּפֵיל קוֹסְט הֶט"],["where_is_the_toilet","waar is het toilet?","וַאר אִיס הֶט טוֹאַלֶט"]]};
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
