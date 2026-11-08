מסך הבית הציג גם כרטיסיות מידע, ועריכת חופשה פעילה נשמרה ישירות למסלול הרשמי. העדכון הופך את הבית לשער חזותי עם תמונת יעד גבוהה, מרכז את המידע בלשונית **פרטי החופשה**, ומפריד בין טיוטת עבודה פרטית, תצוגה מקדימה ופרסום ללקוח.

- ארבע לשוניות שוות וקבועות: בית, מסלול, פרטי החופשה ויצירת קשר. מידע הטיסות, המלון, המסמכים וההזמנה מוצג בכרטיסיות נפתחות בפרטי החופשה.
- תמונת שער ייעודית מנוהלת בדשבורד באמצעות קישור או בחירת תמונה מהמכשיר, עם כיוון מוקד חיתוך אופקי ואנכי. חופשות ישנות ממשיכות לתמוך בתמונת פעילות קיימת וברקע מותג כאשר תמונה חסרה.
- במסלול פתוחה פעילות אחת לכל היותר בכל יום. פתיחת פעילות אחרת סוגרת את הקודמת ושומרת על נראות הכותרת. בשורה הסגורה נשארים שעה, שם וסימון כרטיס שנרכש.
- בתוך פעילות מופיעים ניווט וכרטיס כניסה, ולאחריהם בקשת שינוי מעל דיווח ודירוג. שני אזורי המשוב סגורים לבחירה; יצירת קשר כללית נשארת בלשונית הייעודית.
- אזור זמן של היעד ניתן להגדרה, עם בחירת יום לפי התאריך המקומי המתאים והבהרה בתצוגה. בחופשה ישנה ללא אזור זמן נשמרת התנהגות המכשיר.
- בדשבורד יש עריכת מסמכים לפי שם, סוג וקישור, תמונת שער ותצוגת לקוח של התוכן הנוכחי בעורך. תצוגה מקדימה אינה שומרת ואינה מפעילה פקדי משוב של לקוח.
- טיוטת עבודה של חופשה פעילה נשמרת בטבלה נפרדת ומוגנת לפי בעל החופשה. פרסום בודק את גרסאות החופשה והטיוטה ומעדכן את החופשה הרשמית ומוחק את הטיוטה באותה פעולה; התנגשות אינה דורסת שינוי מקביל.
- ארבע עמודות שער ואזור זמן נוספות כ־nullable, ללא מילוי אוטומטי של נתונים קיימים. קורא החופשה הציבורי שומר רשימת שדות מפורשת; הקורא הישן שומר את צורת התוצאה ומסתיר טיוטות.
- מנגנון ההתחברות הקיים, מסלולים ישנים ומטאדאטה של מסמכים נשמרים. טקסט ישן מומר רק אחרי תצוגה מקדימה והחלה מפורשת.

יכולות המשוב מהשלב הקודם נשמרות: דיווחי פעילות, דירוגי יום וחופשה, בקשות שינוי ותשובות סוכן, שמירה אטומית של שינוי מאושר והיסטוריה המשויכת לפעילות וליום. חלוף שעה אינו מסמן פעילות כבוצעה, ודילוג אינו מבטל הזמנה או יוצר החזר.

**מצב הגרסה:** העבודה בענף `codex/structured-itinerary-client`; ה־PR נשאר טיוטה וללא מיזוג ל־`main`. מיגרציית השער וטיוטות העבודה הותקנה ואומתה בפרויקט הפעיל ב־8 בנובמבר 2026, בגרסה `20261108015359` ובשם `vacation_presentation_drafts`. נתוני החופשות המקוריות והגדרות העסק נשארו ללא שינוי. תצוגת ה־PR נפרסה ואומתה גם בדפדפן מול ה־API האמיתי בחופשת הבדיקה החדשה בלבד. האתר הראשי לא פורסם מחדש.

**בדיקות העדכון הנוכחי:** כל 98 בדיקות JavaScript ודפדפן עברו. PostgreSQL 17 מבודד עבר 128 assertions — 76 לשירות המשוב ו־52 לשער ולטיוטות — וכן תרחיש פרסום מתחרה בשני חיבורי SQL וארבע בדיקות כשל מקדים אטומי. בדיקות הקוד משתמשות בנתונים סינתטיים ומונעות גישה ללקוחות אמיתיים.

**אימות בפרויקט הפעיל:** ארבע העמודות החדשות נמצאו nullable וללא ברירת מחדל; טבלת הטיוטות נמצאה עם RLS וללא גישה ישירה לתפקידי הלקוח; תשע הפונקציות החדשות או המעודכנות נמצאו עם `search_path` ריק וללא הרשאות `PUBLIC`. סבב SQL על חופשת `TEST ONLY` חדשה בלבד אימת שמירה פרטית ללא שינוי התוכן הציבורי, דחיית גרסאות ישנות וגורם שאינו הבעלים, ופרסום מפורש שצורך את הטיוטה. הקורא הציבורי מחזיר רשימת 20 שדות ללא בעלות, טלפון פרטי או טיוטה. זהו אימות בתפקיד `authenticated` ובהקשר הבעלות, ולא בדיקת כניסת Auth חדשה בדפדפן. [פירוט האימות ומגבלותיו](https://github.com/perfectours832/perfect-tours-app/blob/codex/structured-itinerary-client/docs/VALIDATION.md).

**ראיות קודמות, לפני העדכון הנוכחי:** 81 בדיקות JavaScript ודפדפן עברו בממשק ארבע הלשוניות הקודם, ולאחר ניקוי הכפתורים הכפולים עברו שוב 10 בדיקות ניווט. PostgreSQL 17 מבודד עבר 76 בדיקות שמירה ואבטחה ושני תרחישי כשל מקדים עבור מיגרציית המשוב. אלה אינן תוצאות בדיקות של מיגרציית טיוטות העבודה או של הממשק החדש.

**הפעלה קודמת:** מיגרציית המשוב הותקנה ב־6 בנובמבר 2026 לאחר אישור מפורש, ואומתה מול חופשת בדיקה מסומנת ובמטאדאטה של הרשאות/RLS. פרטי ההפעלה הקודמת ב־[ACTIVATION.md](https://github.com/perfectours832/perfect-tours-app/blob/codex/structured-itinerary-client/docs/ACTIVATION.md). חופשה שהמשתמש החל לערוך לשימושו אינה משמשת שוב לבדיקות או לצילומים.

**גבולות:** בחירת קובץ מהמכשיר פועלת לתמונת השער בלבד. מסמכי לקוח מנוהלים בקישורי HTTP/HTTPS; אין עדיין העלאת מסמכים פרטית או חתימת קישורי אחסון. שכפול ימים ופעילויות, הערות פנימיות והיסטוריית גרסאות מלאה נשארו הצעות להמשך. Push, SMS, תזכורות אוטומטיות, מנויים, ריבוי סוכנויות וחנויות אפליקציות אינם חלק מהעדכון. בדיקה פיזית באנדרואיד ואישור בעל הפרויקט נדרשים לפני פרסום האתר הראשי.

[התנהגות הממשק](https://github.com/perfectours832/perfect-tours-app/blob/codex/structured-itinerary-client/docs/CLIENT-EXPERIENCE.md) · [חוזה השער והטיוטות](https://github.com/perfectours832/perfect-tours-app/blob/codex/structured-itinerary-client/docs/VACATION-DRAFTS.md) · [בדיקות לפני פרסום](https://github.com/perfectours832/perfect-tours-app/blob/codex/structured-itinerary-client/docs/RELEASE-CHECKLIST.md)

**צילומי מסך**

הצילומים המקומיים עודכנו מהבדיקות הנוכחיות ומשתמשים בנתונים סינתטיים בלבד. נוספו גם צילומים מהתצוגה המחוברת, בחופשת בדיקה חדשה ומסומנת.

[בית](https://raw.githubusercontent.com/perfectours832/perfect-tours-app/codex/structured-itinerary-client/docs/screenshots/client-home-android.png) · [מסלול](https://raw.githubusercontent.com/perfectours832/perfect-tours-app/codex/structured-itinerary-client/docs/screenshots/client-itinerary-android.png) · [פעילות](https://raw.githubusercontent.com/perfectours832/perfect-tours-app/codex/structured-itinerary-client/docs/screenshots/client-activity-android.png) · [פרטי החופשה](https://raw.githubusercontent.com/perfectours832/perfect-tours-app/codex/structured-itinerary-client/docs/screenshots/client-documents-android.png) · [יצירת קשר](https://raw.githubusercontent.com/perfectours832/perfect-tours-app/codex/structured-itinerary-client/docs/screenshots/client-contact-android.png)

[הגדרות תמונת השער בדשבורד](https://raw.githubusercontent.com/perfectours832/perfect-tours-app/codex/structured-itinerary-client/docs/screenshots/admin-cover-settings-android.png) · [תצוגת לקוח מתוך הדשבורד](https://raw.githubusercontent.com/perfectours832/perfect-tours-app/codex/structured-itinerary-client/docs/screenshots/admin-client-preview-android.png) · [כרטיסיות פרטי החופשה](https://raw.githubusercontent.com/perfectours832/perfect-tours-app/codex/structured-itinerary-client/docs/screenshots/client-trip-details-android.png)


**אימות תצוגת ה־PR:** Chromium ברוחבי 360 ו־393 נטען מול ה־SDK וה־API האמיתיים דרך relay הבודק TLS. אומתו בית עם תמונה ומוקד חיתוך, פרטי החופשה, פתיחת PDF הדוגמה, פעילות פתוחה אחת, בקשת שינוי לפני דיווח ודיווח אופציונלי. לא נמצאו גלילה אופקית, שגיאות דפדפן או כתיבות אוטומטיות. אחרי התאמת כרטיסיית המלון עברו שוב כל 13 בדיקות הניווט; הרצת 98 הבדיקות המלאה קדמה לשינוי תצוגה קטן זה.

[שער מחובר](https://raw.githubusercontent.com/perfectours832/perfect-tours-app/codex/structured-itinerary-client/docs/screenshots/vacation-home-live-393.png) · [פרטי חופשה מחוברים](https://raw.githubusercontent.com/perfectours832/perfect-tours-app/codex/structured-itinerary-client/docs/screenshots/vacation-details-live-393.png) · [פעילות מחוברת](https://raw.githubusercontent.com/perfectours832/perfect-tours-app/codex/structured-itinerary-client/docs/screenshots/vacation-activity-live-393.png)
