# Perfect Tours — השלמת מילוני העברית בכל 252 היעדים: דוח בקרת איכות

**תאריך:** 13 בנובמבר 2026 | **סטטוס:** טיוטת פיתוח מרוכזת; ללא פרסום ל-Production

## מה השתנה בפועל

המשימה מרוכזת **בענף פיתוח אחד** ולא בעשרות סבבים מנותקים, תוך שימור כל המילונים הקיימים והעברית בממשק.

| מדד טכני | לפני | אחרי השלמה זו |
|---|---:|---:|
| צירופי יעד ושפה | 366 | 366 |
| שורות | 4,758 | 4,758 |
| תרגומים מקומיים קיימים | 4,248 | **4,696** |
| תרגומים מקומיים חסרים | 510 | **62** |
| תעתיקים עבריים / ביטויים בעברית קריאה | 4,095 | **4,696** |
| תעתיקים חסרים | 663 | **62** |
| שפות ראשיות מלאות טכנית | 243 | **251** |
| יעדים שכל שפותיהם מלאות טכנית | 207 | **236** |
| יעדים ששפה ראשית מלאה אך משנית עדיין חסרה | 36 | **15** |

נוספו **448** ביטויים ו-**601** תעתיקים/עזרי קריאה, על פני **49 צירופי יעד–שפה ב-39 שפות**. מצב מלא טכנית פירושו קיום טקסט ותעתיק, **לא** תרגום/הגייה מדויקים ברמת דובר שפת אם ולא אודיו שתואם בפועל למכשיר.

## אזהרות קבועות

1. **אין אישור דוברי שפת אם לאף שפה חדשה בפרויקט**. הגייה בעברית היא קירוב והניסוחים הוצלבו מול מקורות כתובים ברמות איכות שונות.
2. **קול אמיתי במכשיר Android עדיין לא נבדק**. הקוד מסתיר את הרמקול אם אין קול תואם. אין להחליף אוטומטית לקול של שפה קרובה.
3. **הבדלי שפה וניבים חשובים**: פפיאמנטו בארובה שונה בכתיב מפפיאמנטו/פפיאמנטוּ בבונייר ובקוראסאו; סוואטי שונה מנדבלה; נדבלה של זימבבואה שונה מדרום אפריקה; מנקס אין תשובת כן/לא אוניברסלית; קורדית בעיראק דורשת סימון סוראני, לא 'כורדית' כללית; קצ'ואה בבוליביה אינה בהכרח ניב קוסקו.
4. ביטויים חסרים נשארו **חסרים בכוונה** ולא הוחלפו בתרגום מכונה ללא אימות, בתעתיק משפה שכנה או בדיבור בשפה הלא נכונה.
5. **רישוי**: חלק מהנתונים מסתמכים על Wikivoyage / Wiktionary בתנאי CC BY-SA. יש לבצע בדיקת עמידה בתנאי ייחוס, שמירה על ShareAlike והפצת נתוני ביטויים נגזרים לפני הפעלת מנויים מסחריים.

## רישום המקורות — קישורי בדיקה לפי שפה

המקורות שלהלן הם נקודת מוצא לבקרת נתונים ולשיוך רישוי. **נוכחות קישור אינה אישור שכל משפט עבר בדיקת שפת אם או שמקור נתון תומך בכל 13 הנוסחים**.

| קוד שפה | מדריך מקור / גוף מקומי |
|---|---|
| `ps` | https://en.wikivoyage.org/wiki/Pashto_phrasebook |
| `tk` | https://en.wikivoyage.org/wiki/Turkmen_phrasebook |
| `rw` | https://en.wikivoyage.org/wiki/Kinyarwanda_phrasebook |
| `rn` | https://en.wikivoyage.org/wiki/Kirundi_phrasebook |
| `kl` | https://en.wikivoyage.org/wiki/Greenlandic_phrasebook |
| `dz` | https://en.wikivoyage.org/wiki/Dzongkha_phrasebook |
| `ti` | https://en.wikivoyage.org/wiki/Tigrinya_phrasebook |
| `dv` | https://en.wikivoyage.org/wiki/Dhivehi_phrasebook |
| `my` | https://en.wikivoyage.org/wiki/Burmese_phrasebook |
| `ta` | https://www.ethniccommunities.govt.nz/resources/information-and-resources-in-other-languages/greetings-in-different-languages/greetings-in-tamil |
| `ur` | https://www.omniglot.com/language/phrases/urdu.php |
| `gl` | https://www.omniglot.com/language/phrases/galician.php |
| `mi` | https://www.omniglot.com/language/phrases/maori.php |
| `eu` | https://www.omniglot.com/language/phrases/basque.php |
| `lb` | https://en.wikivoyage.org/wiki/Luxembourgish_phrasebook |
| `ny` | https://en.wikivoyage.org/wiki/Nyanja_phrasebook |
| `pap` | https://www.aruba.com/uk/our-island/history-and-culture/papiamento |
| `ln` | https://www.omniglot.com/language/phrases/lingala.htm |
| `st` | https://en.wikivoyage.org/wiki/Southern_Sotho_phrasebook |
| `tl` | https://en.wikivoyage.org/wiki/Tagalog_phrasebook |
| `ch` | https://www.omniglot.com/language/phrases/chamorro.php |
| `ff` | https://en.wikivoyage.org/wiki/Fulfulde_phrasebook |
| `gn` | https://www.omniglot.com/language/phrases/guarani.htm |
| `ht` | https://www.omniglot.com/language/phrases/haitiancreole.php |
| `mg` | https://www.omniglot.com/language/phrases/malagasy.htm |
| `tn` | https://www.omniglot.com/language/phrases/tswana.php |
| `fj` | https://www.omniglot.com/language/phrases/fijian.php |
| `to` | https://www.omniglot.com/language/phrases/tongan.php |
| `sn` | https://www.omniglot.com/language/phrases/shona.php |
| `sg` | https://www.omniglot.com/language/phrases/sango.htm |
| `ay` | https://www.omniglot.com/language/phrases/aymara.htm |
| `gv` | https://www.omniglot.com/language/phrases/manx.php |
| `mh` | https://marshallese.org/beginning-marshallese-phrases/ |
| `la` | https://www.omniglot.com/language/phrases/latin.php |
| `ss` | https://www.omniglot.com/language/phrases/swazi.htm |
| `nd` | https://www.omniglot.com/language/phrases/sindebele.php |
| `nr` | https://www.omniglot.com/language/phrases/southernndebele.htm |
| `na` | https://en.wikivoyage.org/wiki/Nauruan_phrasebook |
| `kg` | https://www.kikongo.mofeko.com/phrases.html |

## 62 החוסרים הנותרים — לא הושלמו ללא הוכחה

| מדינה/ות | שפה | ביטויים שאינם מאומתים עדיין | סיבה |
|---|---|---|---|
| ארגנטינה, פרגוואי | `gn` | please, excuse_me, where_is_the_toilet | אין נוסח שנבדק בהקשר מדויק |
| בורקינה פאסו, גינאה | `ff` | thank_you_very_much, excuse_me, how_much | Fulfulde כולל ניבים אזוריים |
| בוליביה | `ay` | thank_you_very_much, excuse_me, where_is_the_toilet | חסרים תרגומים מאומתים |
| בוליביה | `qu` | כל 13 הביטויים | ניבי קצ'ואה בבוליביה שונים מספרות קוסקו |
| קונגו הדמוקרטית | `kg` | 9 ביטויים | קיקונגו כוללת וריאנטים; אין להעביר ביטויי לינגלה |
| הרפובליקה המרכז־אפריקאית | `sg` | how_much | אין שאלה מאומתת למחיר |
| גואם, מריאנה הצפוניים | `ch` | thank_you_very_much | אין נוסח מוגבר מאומת |
| האי מאן | `gv` | yes, no | אין 'כן/לא' אחידים; התשובה תלויה בפועל ובשאלה |
| עיראק | `ku` | כל 13 הביטויים | דרוש בידול Sorani / Kurmanji לפני מיפוי ו-TTS |
| נאורו | `na` | excuse_me, how_much, where_is_the_toilet | אין סימוכין מספקים לכל השאלות |
| הוותיקן | `la` | good_evening | הקשר לטיני כנסייתי/קלאסי, לא נמצאה חלופה בטוחה |
| דרום אפריקה | `nr` | good_evening | הפרדה מהניב של זימבבואה |
| זימבבואה | `sn` | thank_you_very_much | נוסח מובחן מ-'thank you' טעון מקור |
| זימבבואה | `nd` | thank_you_very_much | נוסח מובחן טעון מקור |

**דוח CSV הוא מקור האמת** לספירות המדויקות בכל 366 הצירופים: `docs/DICTIONARY-AUDIT-ALL-252-LANGUAGES-2026-11-13.csv`. האמור לעיל נועד לאפשר עבודת לוקליזציה של דוברי שפת אם, ולא להעניק תו שלמות מדומה.

## שער האיכות לפני מעבר לאנגלית

- להשלים את 62 החוסרים רק כנגד מקורות בטוחים או לשמר במפורש חריגים כשלא קיימת מקבילה פשוטה (למשל כן/לא במנקס).
- לבצע דגימה ביקורתית של **כל המילונים החדשים**, החל מהשפות עתירות הסיכון: דזונגקה, תיגרינית, דיבהי, בורמזית, גרינלנדית, סוראני/קצ'ואה.
- לקבל אישור איכות אנושי מהשפה המקורית, לרבות שימוש מנומס/זכר-נקבה, ניבים, ניקוד/טונים ומבנה המשפט.
- לבצע בדיקות TTS אמיתיות במכשירי Android ובדפדפנים רלוונטיים; לתעד אילו שפות נשארות ללא קול.
- להשאיר את סדר העמודות: **מימין** משמעות בעברית ומתחתיה תעתיק עברי; **משמאל** כפתור שמע מעל הטקסט המקומי.
- לא לפרסם Production; מיזוג `main` רק לאחר בדיקות קוד ורגרסיות מלאות ואימות היעדר התנגשויות PR.

**הערת בדיקות:** בדיקות אוטומטיות בודקות נוכחות, התאמה מדויקת של מחרוזת התעתיק לתרגום, ומניעת רמקול מטעה, אבל אינן מוכיחות הגייה נכונה או אמינות תרגום אנושית.


## אימות נקודתי נוסף לאחר ההשלמה המרוכזת — 13 בנובמבר 2026

**הספירה שמופיעה בטבלאות ההיסטוריות למעלה מתייחסת למצב לפני הבדיקה הנוספת.** בארבע משבצות נמצאו ביטויי תודה מוגברת שמופיעים במקורות כתובים: צ׳מורו בגואם ובאיי מריאנה, שונה ונדבלה צפונית בזימבבואה. למילים צורפו עזרי קריאה עבריים מקורבים בלבד, **לא הקלטות ולא אישור שפת אם**. לאחר העדכון נותרו **58 חוסרים ב־13 צירופי יעד־שפה**; המספרים המעודכנים נמצאים בדוח הכולל וב־CSV. ראו `docs/DICTIONARY-AUDIO-AND-LINGUISTIC-GATE-2026-11-13.md`.
