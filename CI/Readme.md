# שלב 3 — CI Pipeline (feature/ci)

## מה עשינו

הגדרנו שני pipelines אוטומטיים שמבנים ומעלים images לDockerHub בכל פוש לrepository:
אחד בGitHub Actions ואחד בJenkins.

---

## GitHub Actions

**קובץ:** `.github/workflows/ci.yml`

**מה הוגדר:**
- Trigger אוטומטי על כל Push או PR למ-`main` שמכיל שינויים בתיקיית `app/`
- Login אוטומטי לDockerHub עם secrets מGitHub
- Build ו-push של image לbackend עם שני tags: `latest` ו-`<commit-sha>`
- Build ו-push של image לfrontend עם אותם tags

**למה SHA?** — כדי שאפשר לדעת בדיוק באיזה commit כל image נבנה, וכדי שArgoCD יזהה שינוי ויעשה redeploy.

**Secrets שהוגדרו ב-GitHub:**
- `DOCKERHUB_USERNAME`
- `DOCKERHUB_TOKEN`

---

## Jenkins

**קובץ:** `CI/Jenkinsfile`

**מה הוגדר:**
- Poll SCM כל 2 דקות — Jenkins בודק אם יש commit חדש ומריץ את ה-pipeline אוטומטית
- שני stages מקבילים (`parallel`) — backend ו-frontend נבנים בו-זמנית, חוסך זמן
- Login לDockerHub דרך credentials מוצפנים ב-Jenkins
- Build ו-push של שני images

**Credentials שהוגדרו ב-Jenkins:**
- `dockerhub-user`
- `dockerhub-pass`

---

## Images שנוצרים

```
<user>/eventhub-backend:latest
<user>/eventhub-backend:<commit-sha>

<user>/eventhub-frontend:latest
<user>/eventhub-frontend:<commit-sha>
```

---

## Flow

```
git push (שינוי ב-app/)
        │
        ├── GitHub Actions (מיידי)
        │       └── build + push → DockerHub
        │
        └── Jenkins (עד 2 דקות)
                └── build + push → DockerHub (parallel)
```
