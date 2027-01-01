<div dir="rtl">

# פרטים טכניים
פרויקט אקדמי לא מסחרי של סטודנט. אינו אפליקציה רשמית של אוניברסיטת בר-אילן. בעיות ושאלות: בלשונית Issues של המאגר.

משווה הליכה, שאטל+הליכה ואופניים מכל שער, חניון, תחנה או GPS אל כל בניין, ואומר מתי לצאת כדי להגיע בשעה מסוימת.

## מה יש כאן
- `index.html` – הדף ש-GitHub Pages פותח: אותה אפליקציה, עם הקבצים שב-`public/`. נוצר ב-`npm run build`.
- `download/biu-nav.apk` – אנדרואיד 7 ומעלה. עומד בפני עצמו: המפה והניתוב בתוך האפליקציה, השאטלים ישירות מאתר השאטלים.
- `dist/biu-nav.html` – דף אחד שנפתח בכל דפדפן. זמני שאטל חיים רק אם אתר השאטלים מתיר גישה מדפים אחרים; אחרת לפי תדירות.
- שרת + אתר: `npm start` (Node 20+, בלי התקנות), http://127.0.0.1:8080. זמני שאטל חיים ו-API ב-`/api/v1/*` (מפרט: `/openapi.json`). הדגמה: `npm run demo`. בדיקות: `npm test`.

ב-GitHub Pages אין נתונים חיים על שאטלים וחניונים, מאותה סיבה. מיקום בדפדפן דורש HTTPS.

## כתובת אינטרנט עם נתונים חיים
דף שנפתח כקובץ לא יכול לקרוא נתונים מאתר השאטלים. כדי שהדף יעבוד חי בכל טלפון, כולל אייפון, מעלים אותו ל-Cloudflare Workers (נדרש חשבון): `npx wrangler login` ואז `npx wrangler deploy` מתוך התיקייה. `src/worker.js` מגיש את הדף ומעביר את שלוש הבקשות לאתר השאטלים. שרת Node (`npm start`) עושה אותו דבר על מחשב או שרת משלך.

## בנייה
`npm run build` יוצר את `public/campus.js` ואת הדף היחיד מתוך `data/ways.txt` והטבלאות ב-`scripts/build.py` (שם מעדכנים מבנים, שערים ושעות). `android/build.sh` בונה את ה-APK בלי Gradle. ה-APK נחתם במפתח `android/test.keystore`, שלא נמצא במאגר. בלעדיו הבנייה יוצרת מפתח חדש, ואז צריך להסיר את הגרסה הקודמת מהטלפון לפני ההתקנה.

## חניונים
המקור: `GetFacilityCounters` של מפעיל החניונים (IPI). `/api/v1/parking` מחזיר לכל חניון `free`, `capacity`, `status` ו-`updatedAt`. `counterValue` מפורש כמקומות פנויים לפי ספי המפעיל (8 ומעלה פנוי, 1 מלא) ומוגבל לקיבולת, כי המונה סוטה לפעמים מעליה. אם Node מחזיר `UNABLE_TO_VERIFY_LEAF_SIGNATURE`, חסרה בשרת שלהם תעודת ביניים: מורידים אותה ומריצים עם `NODE_EXTRA_CA_CERTS=file.pem`. לא מכבים את בדיקת התעודה.

## מקורות ודיוק
- מבנים: מפת הקמפוס הרשמית. מיקומים: OpenStreetMap, ו-18 מבנים לפי הניווט הרשמי של האוניברסיטה (נקרא ב-1.1.2027, כל הנקודות ב-`data/official.txt`: `exact` נקראה מתוך הפריט, `pin` נמדדה מהסיכה במפה ושויכה לפי קרבה). המיקומים הוצלבו ב-1.1.2027 מול גוגל מפות וצילום האוויר שלו; לבניינים 301, 306 ו-1300B הסיכה הרשמית אינה על הבניין עצמו ולכן נשאר מיקום OpenStreetMap או המפה הרשמית. 509, 801 ו-906 הם אומדן (`approx`).
- שבילים: © תורמי OpenStreetMap, רישיון ODbL.
- שערים, חניונים ושעות שאטל: דף התחבורה והחניה של האוניברסיטה, ינואר 2027. חגים ומועדים מיוחדים לא כלולים. בשבת מניחים שרק שערים 2 ו-15 פתוחים.
- מיקום שער 15 הוא לפי הניווט הרשמי, בזיהוי על דרך האלימינציה. מיקום שער 2, חיבורי השביל אליהם וחיבורים בפארק ה-100 הושלמו ידנית (`@link`) וצריך לאמת אותם בשטח.
- הנחות: הליכה 80 מ'/דקה, המתנה של עד 7 דקות לשאטל כשאין נתון חי.

## מפה ומבט ראשון
צורות המבנים, הגינות והרחובות ב-`data/shapes.json` נגזרו ממפת OpenStreetMap (© תורמי OpenStreetMap, ODbL). `public/street.js` מצייר מהן את המבט הראשון ב-WebGL. גובה המבנים הוא הערכה. הוראות הפנייה: `Engine.guide` ב-`public/engine.js`.

## גרסה 3
`data/i18n.txt`: כל התרגומים. `data/around.json`: תחנות אוטובוס וחניה מחוץ לקמפוס. `public/map.webp`, `public/ground.webp`, `public/tree.webp`: התמונות של המפה הריאליסטית, שצוירו עם `tools/`.

## גרסה 3.2: שירותים חיצוניים וקרדיטים
- מפה, כתובות ומסלולי נסיעה: © תורמי [OpenStreetMap](https://www.openstreetmap.org/copyright) (ODbL), Nominatim, ושירות OSRM של FOSSGIS.
- תחבורה ציבורית: [Transitous](https://transitous.org/sources), לפי לוחות הזמנים של משרד התחבורה.
- דיווחים על הדרכים: מבזקי ynet ו-וואלה, לשימוש לא מסחרי. מוצגות כותרות עם קישור למקור.
- הקול בעברית נוצר עם BlueTTS (מודל BlueV3, קול Noa) לפי הגייה שנכתבה ב-`tools/voice/hebrew.py`. מכל קטע הוקלטו עד ארבע גרסאות, ונבחרה זו שזיהוי הדיבור Whisper הבין הכי טוב. שאר הקולות נוצרו עם [Piper](https://github.com/rhasspy/piper): אמהרית בקול cs_CZ-jirka (CC0), אנגלית בקול LJ Speech (נחלת הכלל), ערבית בקול ar_JO-SA_dii של OpenVoiceOS ו-TigreGotico. הקבצים `public/voice-ar.*` ברישיון [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/).
- יצירת ההקלטות: `node tools/voice/clips.mjs` ואז `tools/voice/make.py`.

## רישיון
הקוד ברישיון MIT (`../LICENSE`). הרישיון לא חל על חומרים של אחרים:
- נתוני המפה ומה שנגזר מהם (`data/ways.txt`, `data/shapes.json`, `data/around.json`, `public/campus.js`): © תורמי OpenStreetMap, ODbL 1.0.
- `public/voice-ar.*`: ‏CC BY-NC-SA 4.0.
- הגופן Rubik בתוך `public/rubik.css`: ‏SIL Open Font License 1.1.
- דוגמאות של תשובות משירותים חיצוניים (`src/*.sample.json`, `test/osrm.sample.json`) ו-`data/official.txt`: שייכות למקורות שלהן.

## בתים מחוץ לקמפוס
`tools/town.py` מחלץ את קווי המתאר של הבתים מתמונת המפה של OpenStreetMap ושומר אותם ב-`data/town.json` (© תורמי OpenStreetMap, ‏ODbL 1.0). מספר הקומות הוא הערכה לפי שטח הבית, ולא נתון אמיתי.

## פרטיות
הנתונים נשמרים ב-`localStorage` בשמות שמתחילים ב-`biu-nav.`. כותרת Content-Security-Policy בדף מתירה פנייה רק לארבעת השירותים שמופיעים ב-[PRIVACY.md](../PRIVACY.md), ובדיקה אוטומטית משווה ביניהם. ה-service worker שומר רק את קובצי האפליקציה.

</div>
