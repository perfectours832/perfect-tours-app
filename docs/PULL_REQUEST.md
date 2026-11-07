הלקוח קיבל עמוד ארוך שבו פרטי הנסיעה, המסלול וטפסי המשוב הוצגו יחד. העדכון מסדר את החופשה לארבעה אזורים נפרדים עם ניווט תחתון קבוע ושווה בגודלו: בית, מסלול, מסמכים ויצירת קשר. הסוכן ממשיך לערוך את המסלול הרשמי, לקבל דיווחים ובקשות ולהשיב ללקוח דרך מנגנון השמירה שהופעל.

**מצב ההפעלה:** ב־6 בנובמבר 2026, לאחר אישור מפורש של בעל הפרויקט, הותקנה מיגרציית המשוב ב־Supabase הפעיל. השירות מחובר לתצוגה המקדימה של ה־PR הקיים. סבב שמירה וטעינה דרך ה־API האמיתי עבר בחופשת `TEST ONLY` חדשה ומסומנת אחת. כל החופשות המקוריות והגדרות העסק נותרו ללא שינוי. לא בוצע מיזוג ל־main.

- דף בית המתמקד בתמונת פעילות קיימת, יעד ותאריכים, מלון וניווט ופרטי טיסות. המעבר למסלול ולמסמכים נשאר בתפריט התחתון, ללא כפתורים כפולים בדף הבית. שדות חסרים אינם מוצגים כנתוני דוגמה.
- ארבע לשוניות נפרדות בגודל שווה, שמירת מקום הגלילה בכל אזור ותמיכה בחזרה וקדימה. מסכים לא פעילים מוסתרים, וטיוטות נשמרות במעבר בין האזורים והשפות.
- מסלול עם בחירת ימים וכרטיסיות נפתחות; היום המתאים לתאריך המכשיר נבחר כשקיים תאריך מפורש בתוך טווח החופשה. אחרת מוצג היום הראשון. שינוי ידני נשמר במהלך השימוש בדף.
- פרטי פעילות מופרדים מטפסי דיווח ובקשת שינוי שנפתחים רק לפי בחירה. גם סיכום היום נפתח לפי בחירה. בתצוגה הסגורה נשארים שעה, שם פעילות וסימון כרטיס שנרכש.
- מסמכים מסודרים לפי סוג קיים או שם המסמך, בלי שינוי הנתונים השמורים. אזור קשר מציג רק אמצעי קשר תקינים וזמינים.
- עורך ימים ופעילויות ושימור טקסט ישן ללא המרה אוטומטית.
- דיווחי בוצע, דילגנו ונדחה מבחינתנו, עם סיבה, עיכוב, הערה ודירוג לאחר ביצוע. ללא דיווח מוצג ״לא דווח״.
- דירוגי יום, חופשה ושירות; סיכום יום והעדפות למחר.
- בקשת שינוי נשמרת בנפרד מהמסלול. הסוכן יכול להציע חלופה, לדחות עם הסבר או לערוך ולאשר שינוי בפעולה אטומית ששומרת גם את המסלול הרשמי.
- דוחות משויכים לפעילות וליום: העברת פעילות למחר אינה מעבירה את הדיווח של היום, וגם סיכומי ימים שהוסרו נשארים זמינים.
- שמירה מעורך מיושן אינה דורסת שינוי שאושר בינתיים; טיוטות נשמרות במסך אחרי התנגשות או כשל שמירה.
- מזהי פעילות ויום יציבים נוצרים רק בשמירה יזומה או בהפעלת דיווחים מפורשת. אין שינוי נתונים בעת ביקור לקוח.
- ארבע טבלאות משוב עם RLS וחסימת גישה ישירה. RPC לקוח מוגבלים לקישור החופשה ולפעילות שלה; פעולות סוכן מוגבלות לבעלות מאומתת.
- קורא חופשה חדש עם רשימת שדות מפורשת, שפה וסטטוס, וחסימת טיוטות. מנגנון האימות ומסך הסיסמה נשמרו; ספריית Supabase קובעה לגרסה 2.119.0.

**בדיקות ממשק ארבע הלשוניות — 7 בנובמבר 2026:** כל 81 בדיקות JavaScript ודפדפן עברו: 15 מודל, 21 שירות, 17 דפדפן בסיסיות, 18 לתהליך המשוב ו־10 לניווט ולחוויית הלקוח. נבדקו ארבע לשוניות שוות ברוחבי 360 ו־393, חזרה וקדימה, שימור גלילה/טיוטות/כרטיסיות, בחירת יום לפי התאריך המקומי, טפסי דיווח סגורים כברירת מחדל, מסמכים וקישורי קשר תקינים. כל הבדיקות משתמשות בנתונים סינתטיים ומונעות גישה ללקוחות אמיתיים. בדיקות התחביר ו־git diff --check עברו.

לאחר הסרת הכפתורים הכפולים מגוף הבית הורצו שוב כל 10 בדיקות הניווט והן עברו, לצד בדיקות תחביר ו־git diff --check. הרצת 81 הבדיקות המלאה קדמה לניקוי זה.

**ראיות קודמות למסד ללא שינוי בקוד השרת בעדכון זה:** PostgreSQL 17 מקומי ומבודד עבר 76 בדיקות אבטחה ושמירה ושני תרחישי כשל מקדים אטומי.

השינוי הנוכחי בתצוגה ובניווט אינו מוסיף מיגרציה או משנה את הגדרות Supabase. לבדיקת התצוגה המקדימה עודכנו בחופשת `TEST ONLY` הקיימת בלבד תמונת פעילות לדוגמת רומא ציבורית מ־Unsplash ופרטי מלון וטיסות המסומנים כדוגמה ללא הזמנות אמיתיות; טביעות המידע של הלקוחות המקוריים נשארו ללא שינוי. [התנהגות הממשק ומגבלותיו](https://github.com/perfectours832/perfect-tours-app/blob/codex/structured-itinerary-client/docs/CLIENT-EXPERIENCE.md) מתועדות בנפרד.

**אימות ההפעלה:** ארבע טבלאות המשוב נמצאו עם RLS וללא גישה ישירה לתפקידים הציבוריים; 16 הפונקציות נמצאו עם הרשאות מדויקות וללא הרשאות PUBLIC. קורא החופשה מחזיר רשימת 16 שדות מפורשת. שמונה בקשות HTTP אמיתיות עם קישורים לא תקינים או ללא הרשאת סוכן נחסמו בקוד `42501`.

**סבב אמיתי בחופשת הבדיקה:** קריאות HTTP אימתו דיווח פעילות, דירוג ועיכוב, סיכום יום והעדפות למחר, משוב חופשה ושירות ושלוש בקשות שינוי עם ניסיון חוזר ללא כפילות. פעולות סוכן אומתו בשרת בתפקיד `authenticated` ובהקשר הבעלות של חופשת הבדיקה: קריאה, חלופה, דחייה, אישור אטומי ושינוי מסלול, דחיית גרסה ישנה ודחיית גורם שאינו הבעלים. קריאת הלקוח לאחר מכן אישרה את התשובות, המצבים והשינוי הרשמי. פעולות הלקוח לא שינו בעצמן את המסלול הרשמי. נשארה בקשת בדיקה ממתינה להתנסות בעל הפרויקט.

[תוצאות מפורטות](https://github.com/perfectours832/perfect-tours-app/blob/codex/structured-itinerary-client/docs/VALIDATION.md) · [תיעוד ההפעלה](https://github.com/perfectours832/perfect-tours-app/blob/codex/structured-itinerary-client/docs/ACTIVATION.md) · [שירות המשוב](https://github.com/perfectours832/perfect-tours-app/blob/codex/structured-itinerary-client/docs/FEEDBACK-SETUP.md) · [בדיקות לפני פרסום](https://github.com/perfectours832/perfect-tours-app/blob/codex/structured-itinerary-client/docs/RELEASE-CHECKLIST.md)

**עדיין לא פעיל:** Push, SMS, תזכורות ושליחה אוטומטית; צבירה לפי ספק, מנויים, ריבוי סוכנויות וחנויות אפליקציות. טרם הושלמו בדיקה פיזית באנדרואיד ואישור השימוש של בעל הפרויקט. בדיקות מסמכים ואיפוס סיסמה אמיתי נשארו מחוץ לסבב המשוב.

תמונת הבית נלקחת מתמונת הפעילות הראשונה בעלת קישור HTTP/HTTPS תקין. עדיין אין שדה או בורר נפרד לתמונת שער. כאשר אין תמונה זמינה מוצג רקע מותג.

**אימות התצוגה המחוברת:** ארבע הלשוניות, תמונת הבית, פרטי המלון והטיסות המסומנים ודיווח שנשמר קודם נטענו מול ה־API האמיתי בחופשת הבדיקה בלבד. ברוחבי 360 ו־393 לא נמצאו גלילה אופקית, שגיאות דפדפן או כתיבות אוטומטיות. `main` והאתר הראשי נשארו בגרסה המקורית.

**תמונות מבדיקות — נתונים סינתטיים בלבד**

[בית בתצוגה המחוברת לפני הסרת הכפתורים](https://raw.githubusercontent.com/perfectours832/perfect-tours-app/codex/structured-itinerary-client/docs/screenshots/client-home-live-android.png) · [מסלול בתצוגה המחוברת](https://raw.githubusercontent.com/perfectours832/perfect-tours-app/codex/structured-itinerary-client/docs/screenshots/client-itinerary-live-android.png)

[בית](https://raw.githubusercontent.com/perfectours832/perfect-tours-app/codex/structured-itinerary-client/docs/screenshots/client-home-android.png) · [מסלול](https://raw.githubusercontent.com/perfectours832/perfect-tours-app/codex/structured-itinerary-client/docs/screenshots/client-itinerary-android.png) · [פעילות](https://raw.githubusercontent.com/perfectours832/perfect-tours-app/codex/structured-itinerary-client/docs/screenshots/client-activity-android.png) · [מסמכים](https://raw.githubusercontent.com/perfectours832/perfect-tours-app/codex/structured-itinerary-client/docs/screenshots/client-documents-android.png) · [יצירת קשר](https://raw.githubusercontent.com/perfectours832/perfect-tours-app/codex/structured-itinerary-client/docs/screenshots/client-contact-android.png)

[דיווח ודירוג פעילות](https://raw.githubusercontent.com/perfectours832/perfect-tours-app/codex/structured-itinerary-client/docs/screenshots/feedback-activity-android.png) · [דוח הסוכן ובקשות שינוי](https://raw.githubusercontent.com/perfectours832/perfect-tours-app/codex/structured-itinerary-client/docs/screenshots/feedback-agent-android.png) · [ממשק הלקוח המלא](https://raw.githubusercontent.com/perfectours832/perfect-tours-app/codex/structured-itinerary-client/docs/screenshots/feedback-client-android.png)

<details>
<summary>צילום דיווח ודירוג פעילות</summary>

![דיווח פעילות עם נתוני בדיקה](https://raw.githubusercontent.com/perfectours832/perfect-tours-app/codex/structured-itinerary-client/docs/screenshots/feedback-activity-android.png)

</details>

<details>
<summary>צילום דוח סוכן</summary>

![דוח סוכן עם נתוני בדיקה](https://raw.githubusercontent.com/perfectours832/perfect-tours-app/codex/structured-itinerary-client/docs/screenshots/feedback-agent-android.png)

</details>
