/* Generic country guides from openly licensed reference data, complemented by editorial destination modules.
 * Reference: annexare/Countries (MIT), https://github.com/annexare/Countries
 * Timezones: ramazancetinkaya/global-timezone-tracker (MIT),
 * https://github.com/ramazancetinkaya/global-timezone-tracker
 * Population is requested live from World Bank and is never guessed.
 */
(function(root, factory) {
  'use strict';
  const api = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.DestinationCountryReference = api;
})(typeof globalThis === 'object' ? globalThis : this, function(root) {
  'use strict';
  // name, native name, capital, currencies, languages, IANA timezones, continent
  const countryRows = {"AC":["Ascension Island","Ascension Island","Georgetown",["SHP"],["en"],[],"AF"],"AD":["Andorra","Andorra","Andorra la Vella",["EUR"],["ca"],["Europe/Andorra"],"EU"],"AE":["United Arab Emirates","دولة الإمارات العربية المتحدة","Abu Dhabi",["AED"],["ar"],["Asia/Dubai"],"AS"],"AF":["Afghanistan","افغانستان","Kabul",["AFN"],["ps","fa","uz","tk"],["Asia/Kabul"],"AS"],"AG":["Antigua and Barbuda","Antigua and Barbuda","Saint John's",["XCD"],["en"],["America/Antigua"],"NA"],"AI":["Anguilla","Anguilla","The Valley",["XCD"],["en"],["America/Anguilla"],"NA"],"AL":["Albania","Shqipëria","Tirana",["ALL"],["sq"],["Europe/Tirane"],"EU"],"AM":["Armenia","Հայաստան","Yerevan",["AMD"],["hy","ru"],["Asia/Yerevan"],"AS"],"AO":["Angola","Angola","Luanda",["AOA"],["pt"],["Africa/Luanda"],"AF"],"AQ":["Antarctica","Antarctica","",[],[],["Antarctica/McMurdo","Antarctica/Casey","Antarctica/Davis","Antarctica/DumontDUrville","Antarctica/Mawson","Antarctica/Palmer","Antarctica/Rothera","Antarctica/Syowa","Antarctica/Troll","Antarctica/Vostok"],"AN"],"AR":["Argentina","Argentina","Buenos Aires",["ARS"],["es","gn"],["America/Argentina/Buenos_Aires","America/Argentina/Cordoba","America/Argentina/Salta","America/Argentina/Jujuy","America/Argentina/Tucuman","America/Argentina/Catamarca","America/Argentina/La_Rioja","America/Argentina/San_Juan","America/Argentina/Mendoza","America/Argentina/San_Luis","America/Argentina/Rio_Gallegos","America/Argentina/Ushuaia"],"SA"],"AS":["American Samoa","American Samoa","Pago Pago",["USD"],["en","sm"],["Pacific/Pago_Pago"],"OC"],"AT":["Austria","Österreich","Vienna",["EUR"],["de"],["Europe/Vienna"],"EU"],"AU":["Australia","Australia","Canberra",["AUD"],["en"],["Australia/Lord_Howe","Antarctica/Macquarie","Australia/Hobart","Australia/Melbourne","Australia/Sydney","Australia/Broken_Hill","Australia/Brisbane","Australia/Lindeman","Australia/Adelaide","Australia/Darwin","Australia/Perth","Australia/Eucla"],"OC"],"AW":["Aruba","Aruba","Oranjestad",["AWG"],["nl","pap"],["America/Aruba"],"NA"],"AX":["Aland","Åland","Mariehamn",["EUR"],["sv"],["Europe/Mariehamn"],"EU"],"AZ":["Azerbaijan","Azərbaycan","Baku",["AZN"],["az"],["Asia/Baku"],"AS"],"BA":["Bosnia and Herzegovina","Bosna i Hercegovina","Sarajevo",["BAM"],["bs","hr","sr"],["Europe/Sarajevo"],"EU"],"BB":["Barbados","Barbados","Bridgetown",["BBD"],["en"],["America/Barbados"],"NA"],"BD":["Bangladesh","Bangladesh","Dhaka",["BDT"],["bn"],["Asia/Dhaka"],"AS"],"BE":["Belgium","België","Brussels",["EUR"],["nl","fr","de"],["Europe/Brussels"],"EU"],"BF":["Burkina Faso","Burkina Faso","Ouagadougou",["XOF"],["fr","ff"],["Africa/Ouagadougou"],"AF"],"BG":["Bulgaria","България","Sofia",["EUR"],["bg"],["Europe/Sofia"],"EU"],"BH":["Bahrain","‏البحرين","Manama",["BHD"],["ar"],["Asia/Bahrain"],"AS"],"BI":["Burundi","Burundi","Gitega",["BIF"],["fr","rn"],["Africa/Bujumbura"],"AF"],"BJ":["Benin","Bénin","Porto-Novo",["XOF"],["fr"],["Africa/Porto-Novo"],"AF"],"BL":["Saint Barthelemy","Saint-Barthélemy","Gustavia",["EUR"],["fr"],["America/St_Barthelemy"],"NA"],"BM":["Bermuda","Bermuda","Hamilton",["BMD"],["en"],["Atlantic/Bermuda"],"NA"],"BN":["Brunei","Negara Brunei Darussalam","Bandar Seri Begawan",["BND"],["ms"],["Asia/Brunei"],"AS"],"BO":["Bolivia","Bolivia","Sucre",["BOB","BOV"],["es","ay","qu"],["America/La_Paz"],"SA"],"BQ":["Bonaire","Bonaire","Kralendijk",["USD"],["nl","pap"],["America/Kralendijk"],"NA"],"BR":["Brazil","Brasil","Brasília",["BRL"],["pt"],["America/Noronha","America/Belem","America/Fortaleza","America/Recife","America/Araguaina","America/Maceio","America/Bahia","America/Sao_Paulo","America/Campo_Grande","America/Cuiaba","America/Santarem","America/Porto_Velho","America/Boa_Vista","America/Manaus","America/Eirunepe","America/Rio_Branco"],"SA"],"BS":["Bahamas","Bahamas","Nassau",["BSD"],["en"],["America/Nassau"],"NA"],"BT":["Bhutan","ʼbrug-yul","Thimphu",["BTN","INR"],["dz"],["Asia/Thimphu"],"AS"],"BV":["Bouvet Island","Bouvetøya","",["NOK"],["no","nb","nn"],[],"AN"],"BW":["Botswana","Botswana","Gaborone",["BWP"],["en","tn"],["Africa/Gaborone"],"AF"],"BY":["Belarus","Беларусь","Minsk",["BYN"],["be","ru"],["Europe/Minsk"],"EU"],"BZ":["Belize","Belize","Belmopan",["BZD"],["en","es"],["America/Belize"],"NA"],"CA":["Canada","Canada","Ottawa",["CAD"],["en","fr"],["America/St_Johns","America/Halifax","America/Glace_Bay","America/Moncton","America/Goose_Bay","America/Blanc-Sablon","America/Toronto","America/Iqaluit","America/Atikokan","America/Winnipeg","America/Resolute","America/Rankin_Inlet","America/Regina","America/Swift_Current","America/Edmonton","America/Cambridge_Bay","America/Inuvik","America/Vancouver","America/Creston","America/Dawson_Creek","America/Fort_Nelson","America/Whitehorse","America/Dawson"],"NA"],"CC":["Cocos (Keeling) Islands","Cocos (Keeling) Islands","West Island",["AUD"],["en"],["Indian/Cocos"],"AS"],"CD":["Democratic Republic of the Congo","République démocratique du Congo","Kinshasa",["CDF"],["fr","ln","kg","sw","lu"],["Africa/Kinshasa","Africa/Lubumbashi"],"AF"],"CF":["Central African Republic","Ködörösêse tî Bêafrîka","Bangui",["XAF"],["fr","sg"],["Africa/Bangui"],"AF"],"CG":["Republic of the Congo","République du Congo","Brazzaville",["XAF"],["fr","ln"],["Africa/Brazzaville"],"AF"],"CH":["Switzerland","Schweiz","Bern",["CHF","CHE","CHW"],["de","fr","it"],["Europe/Zurich"],"EU"],"CI":["Ivory Coast","Côte d'Ivoire","Yamoussoukro",["XOF"],["fr"],["Africa/Abidjan"],"AF"],"CK":["Cook Islands","Cook Islands","Avarua",["NZD"],["en"],["Pacific/Rarotonga"],"OC"],"CL":["Chile","Chile","Santiago",["CLP","CLF"],["es"],["America/Santiago","America/Coyhaique","America/Punta_Arenas","Pacific/Easter"],"SA"],"CM":["Cameroon","Cameroon","Yaoundé",["XAF"],["en","fr"],["Africa/Douala"],"AF"],"CN":["China","中国","Beijing",["CNY"],["zh"],["Asia/Shanghai","Asia/Urumqi"],"AS"],"CO":["Colombia","Colombia","Bogotá",["COP"],["es"],["America/Bogota"],"SA"],"CR":["Costa Rica","Costa Rica","San José",["CRC"],["es"],["America/Costa_Rica"],"NA"],"CU":["Cuba","Cuba","Havana",["CUP"],["es"],["America/Havana"],"NA"],"CV":["Cabo Verde","Cabo Verde","Praia",["CVE"],["pt"],["Atlantic/Cape_Verde"],"AF"],"CW":["Curacao","Curaçao","Willemstad",["XCG"],["nl","pap","en"],["America/Curacao"],"NA"],"CX":["Christmas Island","Christmas Island","Flying Fish Cove",["AUD"],["en"],["Indian/Christmas"],"AS"],"CY":["Cyprus","Κύπρος","Nicosia",["EUR"],["el","tr","hy"],["Asia/Nicosia","Asia/Famagusta"],"EU"],"CZ":["Czechia","Česko","Prague",["CZK"],["cs"],["Europe/Prague"],"EU"],"DE":["Germany","Deutschland","Berlin",["EUR"],["de"],["Europe/Berlin","Europe/Busingen"],"EU"],"DJ":["Djibouti","Djibouti","Djibouti",["DJF"],["fr","ar"],["Africa/Djibouti"],"AF"],"DK":["Denmark","Danmark","Copenhagen",["DKK"],["da"],["Europe/Copenhagen"],"EU"],"DM":["Dominica","Dominica","Roseau",["XCD"],["en"],["America/Dominica"],"NA"],"DO":["Dominican Republic","República Dominicana","Santo Domingo",["DOP"],["es"],["America/Santo_Domingo"],"NA"],"DZ":["Algeria","الجزائر","Algiers",["DZD"],["ar"],["Africa/Algiers"],"AF"],"EC":["Ecuador","Ecuador","Quito",["USD"],["es"],["America/Guayaquil","Pacific/Galapagos"],"SA"],"EE":["Estonia","Eesti","Tallinn",["EUR"],["et"],["Europe/Tallinn"],"EU"],"EG":["Egypt","مصر‎","Cairo",["EGP"],["ar"],["Africa/Cairo"],"AF"],"EH":["Western Sahara","الصحراء الغربية","El Aaiún",["MAD","DZD","MRU"],["es"],["Africa/El_Aaiun"],"AF"],"ER":["Eritrea","ኤርትራ","Asmara",["ERN"],["ti","ar","en"],["Africa/Asmara"],"AF"],"ES":["Spain","España","Madrid",["EUR"],["es","eu","ca","gl","oc"],["Europe/Madrid","Africa/Ceuta","Atlantic/Canary"],"EU"],"ET":["Ethiopia","ኢትዮጵያ","Addis Ababa",["ETB"],["am"],["Africa/Addis_Ababa"],"AF"],"FI":["Finland","Suomi","Helsinki",["EUR"],["fi","sv"],["Europe/Helsinki"],"EU"],"FJ":["Fiji","Fiji","Suva",["FJD"],["en","fj","hi","ur"],["Pacific/Fiji"],"OC"],"FK":["Falkland Islands","Falkland Islands","Stanley",["FKP"],["en"],["Atlantic/Stanley"],"SA"],"FM":["Micronesia","Micronesia","Palikir",["USD"],["en"],["Pacific/Chuuk","Pacific/Pohnpei","Pacific/Kosrae"],"OC"],"FO":["Faroe Islands","Føroyar","Tórshavn",["DKK"],["fo"],["Atlantic/Faroe"],"EU"],"FR":["France","France","Paris",["EUR"],["fr"],["Europe/Paris"],"EU"],"GA":["Gabon","Gabon","Libreville",["XAF"],["fr"],["Africa/Libreville"],"AF"],"GB":["United Kingdom","United Kingdom","London",["GBP"],["en"],["Europe/London"],"EU"],"GD":["Grenada","Grenada","St. George's",["XCD"],["en"],["America/Grenada"],"NA"],"GE":["Georgia","საქართველო","Tbilisi",["GEL"],["ka"],["Asia/Tbilisi"],"AS"],"GF":["French Guiana","Guyane française","Cayenne",["EUR"],["fr"],["America/Cayenne"],"SA"],"GG":["Guernsey","Guernsey","St. Peter Port",["GBP"],["en","fr"],["Europe/Guernsey"],"EU"],"GH":["Ghana","Ghana","Accra",["GHS"],["en"],["Africa/Accra"],"AF"],"GI":["Gibraltar","Gibraltar","Gibraltar",["GIP"],["en"],["Europe/Gibraltar"],"EU"],"GL":["Greenland","Kalaallit Nunaat","Nuuk",["DKK"],["kl"],["America/Nuuk","America/Danmarkshavn","America/Scoresbysund","America/Thule"],"NA"],"GM":["Gambia","Gambia","Banjul",["GMD"],["en"],["Africa/Banjul"],"AF"],"GN":["Guinea","Guinée","Conakry",["GNF"],["fr","ff"],["Africa/Conakry"],"AF"],"GP":["Guadeloupe","Guadeloupe","Basse-Terre",["EUR"],["fr"],["America/Guadeloupe"],"NA"],"GQ":["Equatorial Guinea","Guinea Ecuatorial","Malabo",["XAF"],["es","fr"],["Africa/Malabo"],"AF"],"GR":["Greece","Ελλάδα","Athens",["EUR"],["el"],["Europe/Athens"],"EU"],"GS":["South Georgia and the South Sandwich Islands","South Georgia","King Edward Point",["GBP"],["en"],["Atlantic/South_Georgia"],"AN"],"GT":["Guatemala","Guatemala","Guatemala City",["GTQ"],["es"],["America/Guatemala"],"NA"],"GU":["Guam","Guam","Hagåtña",["USD"],["en","ch","es"],["Pacific/Guam"],"OC"],"GW":["Guinea-Bissau","Guiné-Bissau","Bissau",["XOF"],["pt"],["Africa/Bissau"],"AF"],"GY":["Guyana","Guyana","Georgetown",["GYD"],["en"],["America/Guyana"],"SA"],"HK":["Hong Kong","香港","City of Victoria",["HKD"],["yue","zh","en"],["Asia/Hong_Kong"],"AS"],"HM":["Heard Island and McDonald Islands","Heard Island and McDonald Islands","",["AUD"],["en"],[],"AN"],"HN":["Honduras","Honduras","Tegucigalpa",["HNL"],["es"],["America/Tegucigalpa"],"NA"],"HR":["Croatia","Hrvatska","Zagreb",["EUR"],["hr"],["Europe/Zagreb"],"EU"],"HT":["Haiti","Haïti","Port-au-Prince",["HTG","USD"],["fr","ht"],["America/Port-au-Prince"],"NA"],"HU":["Hungary","Magyarország","Budapest",["HUF"],["hu"],["Europe/Budapest"],"EU"],"ID":["Indonesia","Indonesia","Jakarta",["IDR"],["id"],["Asia/Jakarta","Asia/Pontianak","Asia/Makassar","Asia/Jayapura"],"AS"],"IE":["Ireland","Éire","Dublin",["EUR"],["ga","en"],["Europe/Dublin"],"EU"],"IL":["Israel","יִשְׂרָאֵל","Jerusalem",["ILS"],["he","ar"],["Asia/Jerusalem"],"AS"],"IM":["Isle of Man","Isle of Man","Douglas",["GBP"],["en","gv"],["Europe/Isle_of_Man"],"EU"],"IN":["India","भारत","New Delhi",["INR"],["hi","en"],["Asia/Kolkata"],"AS"],"IO":["British Indian Ocean Territory","British Indian Ocean Territory","Diego Garcia",["USD"],["en"],["Indian/Chagos"],"AS"],"IQ":["Iraq","العراق","Baghdad",["IQD"],["ar","ku"],["Asia/Baghdad"],"AS"],"IR":["Iran","ایران","Tehran",["IRR"],["fa"],["Asia/Tehran"],"AS"],"IS":["Iceland","Ísland","Reykjavik",["ISK"],["is"],["Atlantic/Reykjavik"],"EU"],"IT":["Italy","Italia","Rome",["EUR"],["it"],["Europe/Rome"],"EU"],"JE":["Jersey","Jersey","Saint Helier",["GBP"],["en","fr"],["Europe/Jersey"],"EU"],"JM":["Jamaica","Jamaica","Kingston",["JMD"],["en"],["America/Jamaica"],"NA"],"JO":["Jordan","الأردن","Amman",["JOD"],["ar"],["Asia/Amman"],"AS"],"JP":["Japan","日本","Tokyo",["JPY"],["ja"],["Asia/Tokyo"],"AS"],"KE":["Kenya","Kenya","Nairobi",["KES"],["en","sw"],["Africa/Nairobi"],"AF"],"KG":["Kyrgyzstan","Кыргызстан","Bishkek",["KGS"],["ky","ru"],["Asia/Bishkek"],"AS"],"KH":["Cambodia","កម្ពុជា","Phnom Penh",["KHR"],["km"],["Asia/Phnom_Penh"],"AS"],"KI":["Kiribati","Kiribati","South Tarawa",["AUD"],["en"],["Pacific/Tarawa","Pacific/Kanton","Pacific/Kiritimati"],"OC"],"KM":["Comoros","Komori","Moroni",["KMF"],["ar","fr"],["Indian/Comoro"],"AF"],"KN":["Saint Kitts and Nevis","Saint Kitts and Nevis","Basseterre",["XCD"],["en"],["America/St_Kitts"],"NA"],"KP":["North Korea","북한","Pyongyang",["KPW"],["ko"],["Asia/Pyongyang"],"AS"],"KR":["South Korea","대한민국","Seoul",["KRW"],["ko"],["Asia/Seoul"],"AS"],"KW":["Kuwait","الكويت","Kuwait City",["KWD"],["ar"],["Asia/Kuwait"],"AS"],"KY":["Cayman Islands","Cayman Islands","George Town",["KYD"],["en"],["America/Cayman"],"NA"],"KZ":["Kazakhstan","Қазақстан","Astana",["KZT"],["kk","ru"],["Asia/Almaty","Asia/Qyzylorda","Asia/Qostanay","Asia/Aqtobe","Asia/Aqtau","Asia/Atyrau","Asia/Oral"],"AS"],"LA":["Laos","ສປປລາວ","Vientiane",["LAK"],["lo"],["Asia/Vientiane"],"AS"],"LB":["Lebanon","لبنان","Beirut",["LBP"],["ar","fr"],["Asia/Beirut"],"AS"],"LC":["Saint Lucia","Saint Lucia","Castries",["XCD"],["en"],["America/St_Lucia"],"NA"],"LI":["Liechtenstein","Liechtenstein","Vaduz",["CHF"],["de"],["Europe/Vaduz"],"EU"],"LK":["Sri Lanka","śrī laṃkāva","Colombo",["LKR"],["si","ta"],["Asia/Colombo"],"AS"],"LR":["Liberia","Liberia","Monrovia",["LRD"],["en"],["Africa/Monrovia"],"AF"],"LS":["Lesotho","Lesotho","Maseru",["LSL","ZAR"],["en","st"],["Africa/Maseru"],"AF"],"LT":["Lithuania","Lietuva","Vilnius",["EUR"],["lt"],["Europe/Vilnius"],"EU"],"LU":["Luxembourg","Luxembourg","Luxembourg",["EUR"],["fr","de","lb"],["Europe/Luxembourg"],"EU"],"LV":["Latvia","Latvija","Riga",["EUR"],["lv"],["Europe/Riga"],"EU"],"LY":["Libya","‏ليبيا","Tripoli",["LYD"],["ar"],["Africa/Tripoli"],"AF"],"MA":["Morocco","المغرب","Rabat",["MAD"],["ar"],["Africa/Casablanca"],"AF"],"MC":["Monaco","Monaco","Monaco",["EUR"],["fr"],["Europe/Monaco"],"EU"],"MD":["Moldova","Moldova","Chișinău",["MDL"],["ro"],["Europe/Chisinau"],"EU"],"ME":["Montenegro","Црна Гора","Podgorica",["EUR"],["sr","bs","sq","hr"],["Europe/Podgorica"],"EU"],"MF":["Saint Martin","Saint-Martin","Marigot",["EUR"],["en","fr","nl"],["America/Marigot"],"NA"],"MG":["Madagascar","Madagasikara","Antananarivo",["MGA"],["fr","mg"],["Indian/Antananarivo"],"AF"],"MH":["Marshall Islands","M̧ajeļ","Majuro",["USD"],["en","mh"],["Pacific/Majuro","Pacific/Kwajalein"],"OC"],"MK":["North Macedonia","Северна Македонија","Skopje",["MKD"],["mk"],["Europe/Skopje"],"EU"],"ML":["Mali","Mali","Bamako",["XOF"],["fr"],["Africa/Bamako"],"AF"],"MM":["Myanmar","မြန်မာ","Naypyidaw",["MMK"],["my"],["Asia/Yangon"],"AS"],"MN":["Mongolia","Монгол улс","Ulan Bator",["MNT"],["mn"],["Asia/Ulaanbaatar","Asia/Hovd"],"AS"],"MO":["Macao","澳門","",["MOP"],["yue","zh","pt"],["Asia/Macau"],"AS"],"MP":["Northern Mariana Islands","Northern Mariana Islands","Saipan",["USD"],["en","ch"],["Pacific/Saipan"],"OC"],"MQ":["Martinique","Martinique","Fort-de-France",["EUR"],["fr"],["America/Martinique"],"NA"],"MR":["Mauritania","موريتانيا","Nouakchott",["MRU"],["ar"],["Africa/Nouakchott"],"AF"],"MS":["Montserrat","Montserrat","Plymouth",["XCD"],["en"],["America/Montserrat"],"NA"],"MT":["Malta","Malta","Valletta",["EUR"],["mt","en"],["Europe/Malta"],"EU"],"MU":["Mauritius","Maurice","Port Louis",["MUR"],["en"],["Indian/Mauritius"],"AF"],"MV":["Maldives","Maldives","Malé",["MVR"],["dv"],["Indian/Maldives"],"AS"],"MW":["Malawi","Malawi","Lilongwe",["MWK"],["en","ny"],["Africa/Blantyre"],"AF"],"MX":["Mexico","México","Mexico City",["MXN"],["es"],["America/Mexico_City","America/Cancun","America/Merida","America/Monterrey","America/Matamoros","America/Chihuahua","America/Ciudad_Juarez","America/Ojinaga","America/Mazatlan","America/Bahia_Banderas","America/Hermosillo","America/Tijuana"],"NA"],"MY":["Malaysia","Malaysia","Kuala Lumpur",["MYR"],["ms"],["Asia/Kuala_Lumpur","Asia/Kuching"],"AS"],"MZ":["Mozambique","Moçambique","Maputo",["MZN"],["pt"],["Africa/Maputo"],"AF"],"NA":["Namibia","Namibia","Windhoek",["NAD","ZAR"],["en","af"],["Africa/Windhoek"],"AF"],"NC":["New Caledonia","Nouvelle-Calédonie","Nouméa",["XPF"],["fr"],["Pacific/Noumea"],"OC"],"NE":["Niger","Niger","Niamey",["XOF"],["fr"],["Africa/Niamey"],"AF"],"NF":["Norfolk Island","Norfolk Island","Kingston",["AUD"],["en"],["Pacific/Norfolk"],"OC"],"NG":["Nigeria","Nigeria","Abuja",["NGN"],["en"],["Africa/Lagos"],"AF"],"NI":["Nicaragua","Nicaragua","Managua",["NIO"],["es"],["America/Managua"],"NA"],"NL":["Netherlands","Nederland","Amsterdam",["EUR"],["nl"],["Europe/Amsterdam"],"EU"],"NO":["Norway","Norge","Oslo",["NOK"],["no","nb","nn"],["Europe/Oslo"],"EU"],"NP":["Nepal","नेपाल","Kathmandu",["NPR"],["ne"],["Asia/Kathmandu"],"AS"],"NR":["Nauru","Nauru","Yaren",["AUD"],["en","na"],["Pacific/Nauru"],"OC"],"NU":["Niue","Niuē","Alofi",["NZD"],["en"],["Pacific/Niue"],"OC"],"NZ":["New Zealand","New Zealand","Wellington",["NZD"],["en","mi"],["Pacific/Auckland","Pacific/Chatham"],"OC"],"OM":["Oman","عمان","Muscat",["OMR"],["ar"],["Asia/Muscat"],"AS"],"PA":["Panama","Panamá","Panama City",["PAB","USD"],["es"],["America/Panama"],"NA"],"PE":["Peru","Perú","Lima",["PEN"],["es"],["America/Lima"],"SA"],"PF":["French Polynesia","Polynésie française","Papeetē",["XPF"],["fr"],["Pacific/Tahiti","Pacific/Marquesas","Pacific/Gambier"],"OC"],"PG":["Papua New Guinea","Papua Niugini","Port Moresby",["PGK"],["en"],["Pacific/Port_Moresby","Pacific/Bougainville"],"OC"],"PH":["Philippines","Pilipinas","Manila",["PHP"],["en","tl"],["Asia/Manila"],"AS"],"PK":["Pakistan","Pakistan","Islamabad",["PKR"],["en","ur"],["Asia/Karachi"],"AS"],"PL":["Poland","Polska","Warsaw",["PLN"],["pl"],["Europe/Warsaw"],"EU"],"PM":["Saint Pierre and Miquelon","Saint-Pierre-et-Miquelon","Saint-Pierre",["EUR"],["fr"],["America/Miquelon"],"NA"],"PN":["Pitcairn Islands","Pitcairn Islands","Adamstown",["NZD"],["en"],["Pacific/Pitcairn"],"OC"],"PR":["Puerto Rico","Puerto Rico","San Juan",["USD"],["es","en"],["America/Puerto_Rico"],"NA"],"PS":["Palestine","فلسطين","Ramallah",["ILS"],["ar"],["Asia/Gaza","Asia/Hebron"],"AS"],"PT":["Portugal","Portugal","Lisbon",["EUR"],["pt"],["Europe/Lisbon","Atlantic/Madeira","Atlantic/Azores"],"EU"],"PW":["Palau","Palau","Ngerulmud",["USD"],["en"],["Pacific/Palau"],"OC"],"PY":["Paraguay","Paraguay","Asunción",["PYG"],["es","gn"],["America/Asuncion"],"SA"],"QA":["Qatar","قطر","Doha",["QAR"],["ar"],["Asia/Qatar"],"AS"],"RE":["Reunion","La Réunion","Saint-Denis",["EUR"],["fr"],["Indian/Reunion"],"AF"],"RO":["Romania","România","Bucharest",["RON"],["ro"],["Europe/Bucharest"],"EU"],"RS":["Serbia","Србија","Belgrade",["RSD"],["sr"],["Europe/Belgrade"],"EU"],"RU":["Russia","Россия","Moscow",["RUB"],["ru"],["Europe/Kaliningrad","Europe/Moscow","Europe/Kirov","Europe/Volgograd","Europe/Astrakhan","Europe/Saratov","Europe/Ulyanovsk","Europe/Samara","Asia/Yekaterinburg","Asia/Omsk","Asia/Novosibirsk","Asia/Barnaul","Asia/Tomsk","Asia/Novokuznetsk","Asia/Krasnoyarsk","Asia/Irkutsk","Asia/Chita","Asia/Yakutsk","Asia/Khandyga","Asia/Vladivostok","Asia/Ust-Nera","Asia/Magadan","Asia/Sakhalin","Asia/Srednekolymsk","Asia/Kamchatka","Asia/Anadyr"],"AS"],"RW":["Rwanda","Rwanda","Kigali",["RWF"],["rw","en","fr"],["Africa/Kigali"],"AF"],"SA":["Saudi Arabia","المملكة العربية السعودية","Riyadh",["SAR"],["ar"],["Asia/Riyadh"],"AS"],"SB":["Solomon Islands","Solomon Islands","Honiara",["SBD"],["en"],["Pacific/Guadalcanal"],"OC"],"SC":["Seychelles","Seychelles","Victoria",["SCR"],["fr","en"],["Indian/Mahe"],"AF"],"SD":["Sudan","السودان","Khartoum",["SDG"],["ar","en"],["Africa/Khartoum"],"AF"],"SE":["Sweden","Sverige","Stockholm",["SEK"],["sv"],["Europe/Stockholm"],"EU"],"SG":["Singapore","Singapore","Singapore",["SGD"],["en","ms","ta","zh"],["Asia/Singapore"],"AS"],"SH":["Saint Helena","Saint Helena","Jamestown",["SHP"],["en"],["Atlantic/St_Helena"],"AF"],"SI":["Slovenia","Slovenija","Ljubljana",["EUR"],["sl"],["Europe/Ljubljana"],"EU"],"SJ":["Svalbard and Jan Mayen","Svalbard og Jan Mayen","Longyearbyen",["NOK"],["no"],["Arctic/Longyearbyen"],"EU"],"SK":["Slovakia","Slovensko","Bratislava",["EUR"],["sk"],["Europe/Bratislava"],"EU"],"SL":["Sierra Leone","Sierra Leone","Freetown",["SLE"],["en"],["Africa/Freetown"],"AF"],"SM":["San Marino","San Marino","City of San Marino",["EUR"],["it"],["Europe/San_Marino"],"EU"],"SN":["Senegal","Sénégal","Dakar",["XOF"],["fr"],["Africa/Dakar"],"AF"],"SO":["Somalia","Soomaaliya","Mogadishu",["SOS"],["so","ar"],["Africa/Mogadishu"],"AF"],"SR":["Suriname","Suriname","Paramaribo",["SRD"],["nl"],["America/Paramaribo"],"SA"],"SS":["South Sudan","South Sudan","Juba",["SSP"],["en"],["Africa/Juba"],"AF"],"ST":["Sao Tome and Principe","São Tomé e Príncipe","São Tomé",["STN"],["pt"],["Africa/Sao_Tome"],"AF"],"SV":["El Salvador","El Salvador","San Salvador",["USD","SVC"],["es"],["America/El_Salvador"],"NA"],"SX":["Sint Maarten","Sint Maarten","Philipsburg",["XCG"],["nl","en"],["America/Lower_Princes"],"NA"],"SY":["Syria","سوريا","Damascus",["SYP"],["ar"],["Asia/Damascus"],"AS"],"SZ":["Eswatini","Eswatini","Lobamba",["SZL"],["en","ss"],["Africa/Mbabane"],"AF"],"TA":["Tristan da Cunha","Tristan da Cunha","Edinburgh of the Seven Seas",["SHP"],["en"],[],"AF"],"TC":["Turks and Caicos Islands","Turks and Caicos Islands","Cockburn Town",["USD"],["en"],["America/Grand_Turk"],"NA"],"TD":["Chad","Tchad","N'Djamena",["XAF"],["fr","ar"],["Africa/Ndjamena"],"AF"],"TF":["French Southern Territories","Territoire des Terres australes et antarctiques fr","Port-aux-Français",["EUR"],["fr"],["Indian/Kerguelen"],"AN"],"TG":["Togo","Togo","Lomé",["XOF"],["fr"],["Africa/Lome"],"AF"],"TH":["Thailand","ประเทศไทย","Bangkok",["THB"],["th"],["Asia/Bangkok"],"AS"],"TJ":["Tajikistan","Тоҷикистон","Dushanbe",["TJS"],["tg","ru"],["Asia/Dushanbe"],"AS"],"TK":["Tokelau","Tokelau","Fakaofo",["NZD"],["en"],["Pacific/Fakaofo"],"OC"],"TL":["East Timor","Timor-Leste","Dili",["USD"],["pt"],["Asia/Dili"],"OC"],"TM":["Turkmenistan","Türkmenistan","Ashgabat",["TMT"],["tk","ru"],["Asia/Ashgabat"],"AS"],"TN":["Tunisia","تونس","Tunis",["TND"],["ar"],["Africa/Tunis"],"AF"],"TO":["Tonga","Tonga","Nuku'alofa",["TOP"],["en","to"],["Pacific/Tongatapu"],"OC"],"TR":["Türkiye","Türkiye","Ankara",["TRY"],["tr"],["Europe/Istanbul"],"AS"],"TT":["Trinidad and Tobago","Trinidad and Tobago","Port of Spain",["TTD"],["en"],["America/Port_of_Spain"],"NA"],"TV":["Tuvalu","Tuvalu","Funafuti",["AUD"],["en"],["Pacific/Funafuti"],"OC"],"TW":["Taiwan","臺灣","Taipei",["TWD"],["zh"],["Asia/Taipei"],"AS"],"TZ":["Tanzania","Tanzania","Dodoma",["TZS"],["sw","en"],["Africa/Dar_es_Salaam"],"AF"],"UA":["Ukraine","Україна","Kyiv",["UAH"],["uk"],["Europe/Simferopol","Europe/Kyiv"],"EU"],"UG":["Uganda","Uganda","Kampala",["UGX"],["en","sw"],["Africa/Kampala"],"AF"],"UM":["U.S. Minor Outlying Islands","United States Minor Outlying Islands","",["USD"],["en"],["Pacific/Midway","Pacific/Wake"],"OC"],"US":["United States","United States","Washington D.C.",["USD","USN"],["en"],["America/New_York","America/Detroit","America/Kentucky/Louisville","America/Kentucky/Monticello","America/Indiana/Indianapolis","America/Indiana/Vincennes","America/Indiana/Winamac","America/Indiana/Marengo","America/Indiana/Petersburg","America/Indiana/Vevay","America/Chicago","America/Indiana/Tell_City","America/Indiana/Knox","America/Menominee","America/North_Dakota/Center","America/North_Dakota/New_Salem","America/North_Dakota/Beulah","America/Denver","America/Boise","America/Phoenix","America/Los_Angeles","America/Anchorage","America/Juneau","America/Sitka","America/Metlakatla","America/Yakutat","America/Nome","America/Adak","Pacific/Honolulu"],"NA"],"UY":["Uruguay","Uruguay","Montevideo",["UYU","UYI"],["es"],["America/Montevideo"],"SA"],"UZ":["Uzbekistan","O'zbekiston","Tashkent",["UZS"],["uz","ru"],["Asia/Samarkand","Asia/Tashkent"],"AS"],"VA":["Vatican City","Vaticano","Vatican City",["EUR"],["it","la"],["Europe/Vatican"],"EU"],"VC":["Saint Vincent and the Grenadines","Saint Vincent and the Grenadines","Kingstown",["XCD"],["en"],["America/St_Vincent"],"NA"],"VE":["Venezuela","Venezuela","Caracas",["VES"],["es"],["America/Caracas"],"SA"],"VG":["British Virgin Islands","British Virgin Islands","Road Town",["USD"],["en"],["America/Tortola"],"NA"],"VI":["U.S. Virgin Islands","United States Virgin Islands","Charlotte Amalie",["USD"],["en"],["America/St_Thomas"],"NA"],"VN":["Vietnam","Việt Nam","Hanoi",["VND"],["vi"],["Asia/Ho_Chi_Minh"],"AS"],"VU":["Vanuatu","Vanuatu","Port Vila",["VUV"],["bi","en","fr"],["Pacific/Efate"],"OC"],"WF":["Wallis and Futuna","Wallis et Futuna","Mata-Utu",["XPF"],["fr"],["Pacific/Wallis"],"OC"],"WS":["Samoa","Samoa","Apia",["WST"],["sm","en"],["Pacific/Apia"],"OC"],"XK":["Kosovo","Republika e Kosovës","Pristina",["EUR"],["sq","sr"],[],"EU"],"YE":["Yemen","اليَمَن","Sana'a",["YER"],["ar"],["Asia/Aden"],"AS"],"YT":["Mayotte","Mayotte","Mamoudzou",["EUR"],["fr"],["Indian/Mayotte"],"AF"],"ZA":["South Africa","South Africa","Pretoria",["ZAR"],["af","en","nr","st","ss","tn","ts","ve","xh","zu"],["Africa/Johannesburg"],"AF"],"ZM":["Zambia","Zambia","Lusaka",["ZMW"],["en"],["Africa/Lusaka"],"AF"],"ZW":["Zimbabwe","Zimbabwe","Harare",["ZWG","USD","ZAR","BWP","GBP","AUD","CNY","INR","JPY"],["en","sn","nd"],["Africa/Harare"],"AF"]};
  const continents = {
    AF: {he: 'אפריקה', en: 'Africa'}, AS: {he: 'אסיה', en: 'Asia'},
    EU: {he: 'אירופה', en: 'Europe'}, NA: {he: 'אמריקה הצפונית', en: 'North America'},
    SA: {he: 'אמריקה הדרומית', en: 'South America'}, OC: {he: 'אוקיאניה', en: 'Oceania'},
    AN: {he: 'אנטארקטיקה', en: 'Antarctica'}
  };
  const capitalHebrew = {
    GR:'אתונה',IT:'רומא',FR:'פריז',ES:'מדריד',PT:'ליסבון',GB:'לונדון',DE:'ברלין',
    NL:'אמסטרדם',CH:'ברן',AT:'וינה',BE:'בריסל',CZ:'פראג',HU:'בודפשט',PL:'ורשה',
    AL:'טירנה',RS:'בלגרד',ME:'פודגוריצה',BA:'סרייבו',HR:'זאגרב',BG:'סופיה',
    RO:'בוקרשט',CY:'ניקוסיה',TR:'אנקרה',IL:'ירושלים',AE:'אבו דאבי',JO:'עמאן',
    EG:'קהיר',MA:'רבאט',TN:'תוניס',TH:'בנגקוק',VN:'האנוי',JP:'טוקיו',CN:'בייג׳ינג',
    KR:'סיאול',IN:'ניו דלהי',NP:'קטמנדו',ID:'ג׳קרטה',MY:'קואלה לומפור',
    SG:'סינגפור',PH:'מנילה',LK:'סרי ג׳ייוורדנפורה קוטה',ZA:'פרטוריה',
    KE:'ניירובי',ET:'אדיס אבבה',MU:'פורט לואי',SC:'ויקטוריה',MG:'אנטננריבו',
    US:'וושינגטון',CA:'אוטווה',MX:'מקסיקו סיטי',BR:'ברזיליה',AR:'בואנוס איירס',
    PE:'לימה',CO:'בוגוטה',CL:'סנטיאגו',AU:'קנברה',NZ:'ולינגטון',
    IS:'רייקיאוויק',NO:'אוסלו',SE:'סטוקהולם',DK:'קופנהגן',FI:'הלסינקי',
    IE:'דבלין',MT:'ולטה',UA:'קייב',RU:'מוסקבה',AZ:'באקו',UZ:'טשקנט'
  };
  const knownCities = {
    GR:[
      ['אתונה','Athens','Europe/Athens',['Athina','Αθήνα']],
      ['סלוניקי','Thessaloniki','Europe/Athens',['Thessalonica','Salonika']],
      ['סנטוריני','Santorini','Europe/Athens',['תירה','Thera']],
      ['רודוס','Rhodes','Europe/Athens',['Rodos','Ρόδος']],
      ['כרתים','Crete','Europe/Athens',['הרקליון','Heraklion']],
      ['מיקונוס','Mykonos','Europe/Athens',[]],
      ['קורפו','Corfu','Europe/Athens',['קרקירה','Kerkyra']],
      ['קוס','Kos','Europe/Athens',[]],
      ['זקינתוס','Zakynthos','Europe/Athens',['זאקינטוס']]
    ],
    IT:[['רומא','Rome','Europe/Rome',[]],['מילאנו','Milan','Europe/Rome',['Milano']],['ונציה','Venice','Europe/Rome',['Venezia']],['נאפולי','Naples','Europe/Rome',[]]],
    FR:[['פריז','Paris','Europe/Paris',[]],['ניס','Nice','Europe/Paris',[]]],
    ES:[['מדריד','Madrid','Europe/Madrid',[]],['ברצלונה','Barcelona','Europe/Madrid',[]]],
    AL:[['טירנה','Tirana','Europe/Tirane',[]]],
    RS:[['בלגרד','Belgrade','Europe/Belgrade',[]]],
    GB:[['לונדון','London','Europe/London',[]]],
    AE:[['דובאי','Dubai','Asia/Dubai',[]],['אבו דאבי','Abu Dhabi','Asia/Dubai',[]]],
    TH:[['בנגקוק','Bangkok','Asia/Bangkok',[]],['פוקט','Phuket','Asia/Bangkok',[]]],
    TZ:[['זנזיבר','Zanzibar','Africa/Dar_es_Salaam',['Zanzibar City']]],
    ID:[['באלי','Bali','Asia/Makassar',[]]],
    JP:[['טוקיו','Tokyo','Asia/Tokyo',[]],['אוסקה','Osaka','Asia/Tokyo',[]]],
    RU:[['מוסקבה','Moscow','Europe/Moscow',[]],['סנקט פטרבורג','Saint Petersburg','Europe/Moscow',['סנט פטרסבורג','St Petersburg']],['סוצ׳י','Sochi','Europe/Moscow',['סוצי']],['קאזאן','Kazan','Europe/Moscow',[]],['ולדיווסטוק','Vladivostok','Asia/Vladivostok',[]]],
    US:[['ניו יורק','New York','America/New_York',['NYC']],['לוס אנג׳לס','Los Angeles','America/Los_Angeles',[]]],
    CA:[['טורונטו','Toronto','America/Toronto',[]],['ונקובר','Vancouver','America/Vancouver',[]]]
  };
  const specialAliases = {
    GR:['Hellas','יוון','יָוָן'],NL:['הולנד'],GB:['בריטניה','הממלכה המאוחדת','אנגליה','UK','United Kingdom'],
    US:['ארצות הברית','ארהב','ארה״ב','USA','United States'],AE:['איחוד האמירויות','איחוד האמירויות הערביות','Emirates'],
    CZ:['צ׳כיה',"צ'כיה"],TH:['תאילנד'],ME:['מונטנגרו'],GE:['גאורגיה','גיאורגיה'],
    TR:['טורקיה','תורכיה'],KR:['דרום קוריאה'],MA:['מרוקו'],SC:['סיישל'],
    HK:['הונג קונג','Hong Kong'],MO:['מקאו','Macau','Macao','澳門']
  };
  const greekPhrases = [
    ['hello','שלום','Hello','Γεια σας','יָא סַאס','yah sas'],
    ['good-morning','בוקר טוב','Good morning','Καλημέρα','קַלִימֵרָה','kalimera'],
    ['good-evening','ערב טוב','Good evening','Καλησπέρα','קַלִיסְפֶּרָה','kalispera'],
    ['good-night','לילה טוב','Good night','Καληνύχτα','קַלִינִיחְטָה','kalinychta'],
    ['thank-you','תודה','Thank you','Ευχαριστώ','אֶפְחַרִיסְטוֹ','efcharisto'],
    ['thank-you-very-much','תודה רבה','Thank you very much','Ευχαριστώ πολύ','אֶפְחַרִיסְטוֹ פּוֹלִי','efcharisto poli'],
    ['please','בבקשה','Please','Παρακαλώ','פָּרָקָלוֹ','parakalo'],
    ['excuse-me','סליחה','Excuse me','Συγγνώμη','סִיגְנוֹמִי','signomi'],
    ['goodbye','להתראות','Goodbye','Αντίο','אַדִיוֹ','adio'],
    ['yes','כן','Yes','Ναι','נֶה','ne'],
    ['no','לא','No','Όχι','אוֹחִי','ochi'],
    ['how-much','כמה זה עולה?','How much is it?','Πόσο κάνει;','פּוֹסוֹ קָאנִי','poso kani'],
    ['toilet','איפה השירותים?','Where is the toilet?','Πού είναι η τουαλέτα;','פּוּ אִינֶה אִי טוּאַלֶטָה','pu ine i tualeta']
  ];
  // Spain Spanish: familiar traveller expressions with approximate Hebrew pronunciation.
  // Checked against Omniglot and Wikivoyage; spellings vary by region in Spain.
  const spanishPhrases = [
    ['hello','שלום','Hello','Hola','אוֹלָה','hola'],
    ['good-morning','בוקר טוב','Good morning','Buenos días','בּוּאֶנוֹס דִיאַס','buenos dias'],
    ['good-evening','ערב טוב','Good evening','Buenas tardes','בּוּאֶנַס טַרְדֶס','buenas tardes'],
    ['good-night','לילה טוב','Good night','Buenas noches','בּוּאֶנַס נוֹצ׳ֶס','buenas noches'],
    ['thank-you','תודה','Thank you','Gracias','גְרַתְיָאס','gracias'],
    ['thank-you-very-much','תודה רבה','Thank you very much','Muchas gracias','מוּצ׳ַאס גְרַתְיָאס','muchas gracias'],
    ['please','בבקשה','Please','Por favor','פּוֹר פַבוֹר','por favor'],
    ['excuse-me','סליחה','Excuse me','Perdón','פֶּרְדוֹן','perdon'],
    ['goodbye','להתראות','Goodbye','Hasta luego','אַסְטָה לוּאֶגוֹ','hasta luego'],
    ['yes','כן','Yes','Sí','סִי','si'],
    ['no','לא','No','No','נוֹ','no'],
    ['how-much','כמה זה עולה?','How much does it cost?','¿Cuánto cuesta?','קוּאַנְטוֹ קוּאֶסְטָה','cuanto cuesta'],
    ['toilet','איפה השירותים?','Where is the bathroom?','¿Dónde está el baño?','דוֹנְדֶה אֶסְטָה אֶל בַּנְיוֹ','donde esta el bano']
  ];
  // Approximate Hebrew transliterations; original Russian text cross-checked against Wikivoyage.
  const russianPhrases = [
    ['hello','שלום','Hello','Здравствуйте','זְדְרַאסְטְבוּיְטֶה','zdravstvuyte'],
    ['good-morning','בוקר טוב','Good morning','Доброе утро','דוֹבְּרַיֶה אוּטְרָה','dobroye utro'],
    ['good-evening','ערב טוב','Good evening','Добрый вечер','דוֹבְּרִי וֶצֶ׳ר','dobryy vecher'],
    ['good-night','לילה טוב','Good night','Спокойной ночи','סְפַּקוֹיְנַי נוֹצִ׳י','spokoynoy nochi'],
    ['thank-you','תודה','Thank you','Спасибо','סְפַּסִיבָּה','spasibo'],
    ['thank-you-very-much','תודה רבה','Thank you very much','Большое спасибо','בַּלְשוֹיֶה סְפַּסִיבַּה','bolshoye spasibo'],
    ['please','בבקשה','Please','Пожалуйста','פַּזַ׳אלוּסְטָה','pozhaluysta'],
    ['excuse-me','סליחה','Excuse me','Извините','אִיזְוִינִיטֶה','izvinite'],
    ['goodbye','להתראות','Goodbye','До свидания','דַה סְוִידָאנִיָה','do svidaniya'],
    ['yes','כן','Yes','Да','דָה','da'],
    ['no','לא','No','Нет','נְיֶט','nyet'],
    ['how-much','כמה זה עולה?','How much does it cost?','Сколько это стоит?','סְקוֹלְקָה אֶטָה סְטוֹיִיט','skolko eto stoit'],
    ['toilet','איפה השירותים?','Where is the toilet?','Где туалет?','גְדְיֶה טוּאַלְיֶט','gde tualet']
  ];
  const localeName = (code, type, locale, fallback) => {
    try { return new Intl.DisplayNames([locale], {type}).of(code) || fallback; }
    catch (_) { return fallback; }
  };
  const emoji = code => /^[A-Z]{2}$/.test(code)
    ? Array.from(code).map(ch => String.fromCodePoint(127397 + ch.codePointAt(0))).join('') : '';
  const localNames = (code, fallback) => ({
    he: localeName(code, 'region', 'he', fallback),
    en: localeName(code, 'region', 'en', fallback)
  });
  const text = (he, en, sourceId) => ({text: {he, en}, sourceId});
  const browse = q => 'https://www.google.com/search?q=' + encodeURIComponent(q);
  // Intl.DisplayNames returns bare ISO tags for these languages on some
  // runtimes. Never show "ff" or "fj" as the actual visitor-facing language.
  // Distinguish spoken Cantonese from Mandarin in HK/Macao instead of the
  // ambiguous generic label "Chinese". Both remain independently selectable.
  const chineseLocaleName=(languageCode,countryCode,lang)=>{
    if ((countryCode!=='HK'&&countryCode!=='MO')||!['yue','zh'].includes(languageCode)) return '';
    return languageCode==='yue'
      ? (lang==='he'?'קנטונזית':'Cantonese')
      : (lang==='he'?'סינית מנדרינית':'Mandarin Chinese');
  };
  const languageLabelFallback = Object.freeze({"ff":["פולאנית (פולפולדה)","Fula / Fulfulde"],"rn":["קירונדי","Kirundi"],"dz":["דזונגקה","Dzongkha"],"kg":["קיקונגו","Kikongo"],"sg":["סנגו","Sango"],"fj":["פיג׳ית","Fijian"],"kl":["גרינלנדית (קלאליסוט)","Greenlandic (Kalaallisut)"],"ch":["צ׳מורו","Chamorro"],"gv":["מאנית","Manx"],"mh":["מרשלית","Marshallese"],"na":["נאורואנית","Nauruan"],"ss":["סוואטי","Swati"],"bi":["ביסלמה","Bislama"],"nr":["נדבלה דרומית","Southern Ndebele"],"nd":["נדבלה צפונית","Northern Ndebele"]});
  function build(code, item) {
    const [english, native, capital, currencies, languages, zones, continent] = item;
    const names = localNames(code, english);
    const currencyCode = currencies.find(value => /^[A-Z]{3}$/.test(value)) || '';
    const languageCodes = languages.filter(value => /^[a-z]{2,3}$/.test(value)).slice(0, 4);
    const firstLanguage = languageCodes[0] || '';
    const cityEntries = (knownCities[code] || []).map(([he, en, zone, aliases]) => ({
      names: {he, en}, aliases, timezone: zone, weatherQuery: en + ', ' + english + ' weather'
    }));
    // For multi-timezone countries, don't display an arbitrary country's current time.
    const zone = zones.length === 1 ? zones[0] : '';
    const capitalName = capitalHebrew[code] || capital;
    const sameCapitalCity = cityEntries.find(city => city.names.en.toLowerCase() === capital.toLowerCase());
    if (capital && !sameCapitalCity) {
      cityEntries.push({names: {he: capitalName, en: capital}, timezone: zone,
        weatherQuery: capital + ', ' + english + ' weather'});
    }
    const sources = [
      {id:'country-reference',title:'Countries — annexare (MIT)',url:'https://github.com/annexare/Countries'},
      {id:'timezone-reference',title:'Global timezone tracker (MIT)',url:'https://github.com/ramazancetinkaya/global-timezone-tracker'},
      {id:'world-bank',title:'World Bank — Population, total (SP.POP.TOTL)',
        url:'https://data.worldbank.org/indicator/SP.POP.TOTL?locations=' + code}
    ];
    const guides = {
      code, names, nativeName:native, flag:emoji(code), generic:true,
      aliases:[...(specialAliases[code] || [])],
      excludedAliases: code === 'US' ? ['Georgia','גיאורגיה','גאורגיה','ג׳ורג׳יה'] : [],
      population: null,
      capital: {names:{he:capitalName, en:capital},mapQuery:capital + ', ' + english,sourceId:'country-reference'},
      languages:languageCodes.map(languageCode => ({
        code:languageCode, locale:languageCode+'-'+code,
        names:{he:chineseLocaleName(languageCode,code,'he') || (languageCode === 'pap'
            ? (code === 'AW' ? 'פפיאמנטו' : 'פפיאמנטוּ')
            : languageLabelFallback[languageCode]?.[0] || localeName(languageCode,'language','he',languageCode)),
          en:chineseLocaleName(languageCode,code,'en') || (languageCode === 'pap'
            ? (code === 'AW' ? 'Papiamento' : 'Papiamentu')
            : languageLabelFallback[languageCode]?.[1] || localeName(languageCode,'language','en',languageCode))},
        sourceId:'country-reference'
      })),
      currency:currencyCode ? {code:currencyCode,
        names:{he:localeName(currencyCode,'currency','he',currencyCode),
          en:localeName(currencyCode,'currency','en',currencyCode)},sourceId:'country-reference'} : {},
      timezone:zone, cities:cityEntries,
      facts:continents[continent] ? [
        text(names.he + ' נמצאת באזור ' + continents[continent].he + '.',
          names.en + ' is in ' + continents[continent].en + '.','country-reference')
      ] : [],
      tips:[
        {text:{he:'לפני הנסיעה בדקו דרישות כניסה, תוקף דרכון וביטוח נסיעות מול גורם רשמי.',
          en:'Before departure, verify entry rules, passport validity and travel insurance with official sources.'}},
        {text:{he:'שמרו את פרטי המלון גם במכשיר כדי להציגם לנהג או בעת הצורך.',
          en:'Keep your hotel details on your phone for transfers and emergencies.'}}
      ],
      transport:[{text:{he:'בדקו מראש הגעה משדה התעופה, תעריפי נסיעה ואפשרויות תחבורה ביעד.',
        en:'Check airport transfers, transport options and fares before departure.'}}],
      embassy:[{name:{he:'איתור נציגות ישראל',en:'Find an Israeli mission'},
        text:{he:'חיפוש באתר הרשמי; יש לוודא כתובת ושעות פעילות.',en:'Search the official mission website; verify the address and hours.'},
        url:browse('site:embassies.gov.il Israel embassy ' + english)}],
      chabad:[{name:{he:'איתור בית חב״ד באזור',en:'Find Chabad near the destination'},
        text:{he:'קישור לחיפוש בלבד; זמינות ושירותים אינם מאומתים.',en:'Search link only; locations and services are not verified.'},
        url:'https://www.chabad.org/jewish-centers/'}],
      kosher:[{name:{he:'חיפוש אפשרויות אוכל כשר',en:'Search kosher dining options'},
        text:{he:'לפני הגעה יש לאמת כשרות, פעילות והזמנה מראש.',en:'Confirm supervision, opening and reservations before visiting.'},
        url:browse('kosher food ' + (capital || english) + ' ' + english)}],
      sources
    };
    if (code === 'GR') {
      guides.summary={he:'ערים עתיקות, איים ים־תיכוניים ומעבורות בין יעדים — יוון משלבת היסטוריה, נופים וחופשת ים.',
        en:'Historic cities, Mediterranean islands and ferry connections: Greece combines heritage and coastal escapes.'};
      guides.facts=[
        text('האקרופוליס באתונה הוא אתר מורשת עולמית של אונסק״ו.',
          'The Acropolis of Athens is a UNESCO World Heritage Site.','unesco-acropolis'),
        text('סנטוריני היא חלק מקבוצת איי הקיקלאדים.',
          'Santorini belongs to the Cyclades island group.','greece-santorini'),
        text('ביוון פועלות מעבורות המקשרות בין איים ונמלים; יש לבדוק לוחות זמנים לפני הזמנה.',
          'Ferries connect Greek islands and ports; check timetables before booking.','greece-ferries')
      ];
      guides.phrases=greekPhrases.map(([id,he,en,native,pronunciationHe,pronunciationEn])=>({
        id,he,en,native,pronunciationHe,pronunciationEn,sourceId:'greek-phrasebook'
      }));
      guides.sources.push(
        {id:'unesco-acropolis',title:'UNESCO — Acropolis, Athens',url:'https://whc.unesco.org/en/list/404/'},
        {id:'greece-santorini',title:'Visit Greece — Santorini',url:'https://www.visitgreece.gr/islands/cyclades/santorini/'},
        {id:'greece-ferries',title:'Greek ferry schedules and planning',url:'https://www.visitgreece.gr/'},
        {id:'greek-phrasebook',title:'Wikivoyage — Greek phrasebook',url:'https://en.wikivoyage.org/wiki/Greek_phrasebook'}
      );
    }
    if (code === 'ES') {
      guides.phrases = spanishPhrases.map(([id, he, en, native, pronunciationHe, pronunciationEn]) => ({
        id, he, en, native, pronunciationHe, pronunciationEn, sourceId:'spanish-phrasebook'
      }));
      guides.sources.push({
        id:'spanish-phrasebook', title:'Omniglot — Useful Spanish phrases',
        url:'https://www.omniglot.com/language/phrases/spanish.php'
      });
      guides.sources.push({
        id:'spanish-travel', title:'Wikivoyage — Spanish phrasebook',
        url:'https://en.wikivoyage.org/wiki/Spanish_phrasebook'
      });
    }
    if (code === 'RU') {
      guides.summary = {
        he:'מרחקים עצומים, ערים היסטוריות ונופים מגוונים — רוסיה משתרעת על פני אזורי זמן רבים. לפני כל נסיעה יש לבדוק הנחיות רשמיות עדכניות.',
        en:'Vast distances, historic cities and varied landscapes — Russia spans many time zones. Always check current official travel advisories before a trip.'
      };
      guides.phrases = russianPhrases.map(([id,he,en,native,pronunciationHe,pronunciationEn]) => ({
        id,he,en,native,pronunciationHe,pronunciationEn,sourceId:'russian-phrasebook'
      }));
      guides.sources.push({
        id:'russian-phrasebook',title:'Wikivoyage — Russian phrasebook',
        url:'https://en.wikivoyage.org/wiki/Russian_phrasebook'
      });
    }
    return root.DestinationContentEngine?.enrich?.(guides,{timezoneCount: zones.length}) || guides;
  }
  const all = Object.freeze(Object.entries(countryRows).map(([code, record])=>build(code,record)));
  const guides = editorial => {
    const existing = new Set((Array.isArray(editorial) ? editorial : []).map(guide=>guide?.code));
    return all.filter(guide=>!existing.has(guide.code));
  };
  return Object.freeze({guides, get: code=> all.find(guide=>guide.code===code.toUpperCase())||null, size:all.length});
});
