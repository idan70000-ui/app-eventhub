# שלב 1+2+7 — App, Docker, Tests

> **דרישת פרויקט:** בניית web ו-API עם מסד הנתונים לפי תיאור המוצר (8 נקודות)
> **דרישת פרויקט:** בדיקות ל-API — לפחות בדיקה לכל endpoint (3 נקודות)
> הפרויקט ב-Node.js (במקום Python/Flask) בהתאם לאישור המרצה. pytest הוחלף ב-**Jest** — המקבילה הסטנדרטית לNode.js, אותה מטרה.

## מה עשינו

בנינו את האפליקציה המלאה: backend ב-Node.js, frontend ב-HTML, חיבור ל-MongoDB, Dockerfiles לכל שירות, ו-11 בדיקות Jest.

---

## שלב 1 — App (feature/app)

יצרנו שרת Express עם 6 endpoints:

| Method | Path | תיאור |
|--------|------|-------|
| GET | `/health` | בדיקת תקינות — מחזיר `{ status: "ok" }` |
| GET | `/events` | רשימת כל האירועים מMongoDB |
| POST | `/events` | יצירת אירוע חדש (name, description, date) |
| DELETE | `/events/:id` | מחיקת אירוע |
| POST | `/events/:id/register` | הרשמת משתמש לאירוע |
| GET | `/events/:id/attendees` | רשימת הנרשמים לאירוע |

**frontend** — דף HTML אחד עם UI בעברית (RTL), modals ליצירת אירוע והרשמה, מתקשר לbackend דרך fetch.

**docker-compose.yml** — מרים 3 שירותים: `mongo` (port 27017), `backend` (port 3005), `frontend` (port 8081).

```bash
cd app
docker compose up -d
# Frontend: http://localhost:8081
# Backend:  http://localhost:3005
```

---

## שלב 2 — Docker (feature/docker)

> **דרישת פרויקט:** Dockerfile לכל שירות שרץ כמשתמש רגיל ולא כroot + docker-compose שמרים את כל המערכת בפקודה אחת

יצרנו Dockerfile לכל שירות:

**backend/Dockerfile:**
- בסיס: `node:22-alpine`
- מריץ כ-user לא-root: `USER node` ✅
- מחשיף פורט 3000

**frontend/Dockerfile:**
- בסיס: `nginx:alpine`
- nginx.conf מותאם — מאזין על פורט 8080 (לא 80, כי root נדרש לפורטים מתחת ל-1024)
- הרשאות מוגדרות לתיקיות nginx
- מריץ כ-user לא-root: `USER nginx` ✅
- מחשיף פורט 8080
- **nginx מעביר את בקשות `/events` ל-backend** (`http://backend:3000`), וה-frontend פונה לנתיב יחסי. כך הדף עובד בלי כתובת קבועה, גם ב-docker compose וגם ב-Kubernetes (שם השירות נקרא `backend` בשניהם)
- **`/health`** — endpoint משלו שמחזיר `ok`, ללא תלות ב-backend (משמש את בדיקות ה-readiness וה-liveness)

**docker-compose.yml** — פקודה אחת שמרימה את כל המערכת:
```bash
docker compose up -d   # מרים mongo + backend + frontend
docker compose down    # מורידה הכל
```

---

## שלב 7 — Tests (feature/tests)

כתבנו 11 בדיקות Jest עם in-memory MongoDB (ללא חיבור לDB אמיתי), לפחות בדיקה אחת לכל endpoint:

| # | בדיקה | תוצאה מצופה |
|---|-------|-------------|
| 1 | GET /health | 200 + `{ status: "ok" }` |
| 2 | GET /events בתחילה | מערך ריק |
| 3 | POST /events | 201 + האירוע שנוצר |
| 4 | POST /events ללא שם | 400 + שגיאה |
| 5 | GET /events אחרי יצירה | מחזיר את האירוע |
| 6 | POST register | 200 + שם הנרשם ברשימה |
| 7 | POST register ללא שם | 400 + שגיאה |
| 8 | GET attendees | 200 + רשימת נרשמים |
| 9 | register לid לא קיים | 404 |
| 10 | DELETE /events/:id | 200 + `deleted`, והאירוע כבר לא ברשימה |
| 11 | DELETE לאירוע שלא קיים | 404 + שגיאה |

```bash
cd app/backend
npm install
npm test
```
