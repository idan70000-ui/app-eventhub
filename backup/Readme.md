# שלב 3 — גיבוי MongoDB ל-S3

> **דרישת פרויקט:** סקריפט גיבוי שמגבה את מסד הנתונים, דוחס, מעלה ל-S3 עם תאריך בשם הקובץ, ושומר רק את 7 הגיבויים האחרונים.

## מה עשינו

כתבנו סקריפט `backup.js` (Node.js) שמבצע גיבוי מלא של מסד הנתונים `eventhub` ושומר אותו ב-S3:

1. **גיבוי ודחיסה:** מריץ `mongodump --archive --gzip` ושומר לקובץ זמני
2. **העלאה:** מעלה את הקובץ לדלי S3 עם תאריך ושעה (UTC) בשם
3. **שמירת 7 אחרונים:** מוחק את כל הגיבויים שמעבר ל-7 החדשים ביותר

שם הקובץ ב-S3:

```
eventhub-backup-2026-12-29_08-30-21.archive.gz
```

> הדרישה כתובה כסקריפט Python, והסקריפט נכתב ב-Node.js כדי להישאר באותה שפה של האפליקציה. הלוגיקה זהה.

---

## איך זה עובד

```
mongodump (דחוס) → קובץ זמני → העלאה ל-S3 → מחיקת ישנים (מעבר ל-7) → מחיקת הקובץ הזמני
```

- **העלאה לפני מחיקה:** אם ההעלאה נכשלת, הגיבויים הישנים לא נמחקים.
- **מחיקה זהירה:** הסקריפט מוחק רק קבצים ששמם תואם לתבנית של גיבוי (`eventhub-backup-YYYY-MM-DD_HH-MM-SS.archive.gz`). קבצים אחרים בדלי לא נוגעים.
- **סדר הגיבויים:** נקבע לפי התאריך שבשם הקובץ, ולכן הגיבויים הישנים ביותר הם אלה שנמחקים.
- **כשל:** כל שגיאה (חיבור ל-DB, העלאה) מסתיימת בקוד יציאה שונה מ-0 ובהודעה ברורה.

---

## הגדרות (משתני סביבה)

| משתנה | חובה | ברירת מחדל | תיאור |
|-------|------|-------------|--------|
| `MONGO_URI` | כן | — | כתובת החיבור ל-MongoDB |
| `S3_BUCKET` | כן | — | שם הדלי, למשל `eventhub-backups-idannadler` |
| `S3_PREFIX` | לא | `mongodb/` | תיקייה בתוך הדלי |
| `BACKUP_KEEP` | לא | `7` | כמה גיבויים לשמור |
| `AWS_REGION` | לא | לפי הגדרות AWS | למשל `eu-north-1` |

**אין סיסמאות או מפתחות בקוד.** ההרשאה ל-S3 מגיעה מה-credentials של AWS בסביבה:

- **על שרת ה-k3s ב-AWS:** מה-IAM Role של השרת (`AmazonS3FullAccess`, מוגדר ב-Terraform). אין צורך במפתחות.
- **במחשב מקומי:** מ-`aws configure`.

---

## דרישות להרצה

- Node.js 20 ומעלה
- `mongodump` (MongoDB Database Tools)
- גישה ל-MongoDB ול-S3

---

## הרצה

```bash
cd backup
npm install

export MONGO_URI="mongodb://localhost:27017/eventhub"
export S3_BUCKET="eventhub-backups-idannadler"
export AWS_REGION="eu-north-1"

npm start
```

פלט לדוגמה:

```
INFO Dumping database
INFO Dump ready: eventhub-backup-2026-12-29_08-30-23.archive.gz (355 bytes)
INFO Uploading to s3://eventhub-backups-idannadler/mongodb/eventhub-backup-2026-12-29_08-30-23.archive.gz
INFO Deleted old backup: mongodb/eventhub-backup-2026-12-22_08-30-23.archive.gz
INFO Done. Keeping the latest 7 backups.
```

---

## Docker image

כדי להריץ את הגיבוי בתוך Kubernetes (CronJob) יש `Dockerfile`:

- **Multi-stage:** `mongodump` מועתק מה-image הרשמי `mongo:7`, ו-Node מריץ את `backup.js`
- בסיס `node:22-slim` עם הספרייה `libgssapi-krb5-2` ש-`mongodump` צריך
- רץ כמשתמש רגיל (`node`), לא כ-root
- ה-image כולל רק את `backup.js` ואת התלויות (בלי בדיקות)

```bash
docker build -t eventhub-backup backup
docker run --rm eventhub-backup mongodump --version
```

ההרצה היא עם אותם משתני סביבה (`MONGO_URI`, `S3_BUCKET` ...), ועם ה-IAM Role של השרת ל-S3.

---

## בדיקות

```bash
cd backup
npm test
```

6 בדיקות יחידה (Node test runner, בלי תלויות נוספות): שם הקובץ עם תאריך, אי-מחיקה כשיש 7 גיבויים או פחות, מחיקת הישנים בלבד בלי קשר לסדר, התעלמות מקבצים שאינם גיבויים, ועבודה על פני כמה עמודי רשימה.

## איך נבדק מול S3 אמיתי

הרצנו את הסקריפט 3 פעמים מול MongoDB בקונטיינר, עם `BACKUP_KEEP=2` ו-`S3_PREFIX=backup-test/`:

- ריצה 1 ו-2: הגיבויים הועלו
- ריצה 3: נמחק הגיבוי הישן ביותר
- `aws s3 ls`: נשארו בדיוק 2 קבצים, עם תאריך בשם

קבצי הבדיקה נמחקו בסיום.
