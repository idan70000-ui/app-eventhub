# שלב 3 — CI (GitHub Actions)

> **דרישת פרויקט:** Pipeline כקוד — checkout, בדיקת קוד, בדיקות, בניית images, תיוג לפי commit SHA (לא `latest`), דחיפה ל-ECR, ועדכון התג בריפו ה-GitOps ב-commit.

## מה עשינו

הגדרנו pipeline אוטומטי ב-GitHub Actions (`.github/workflows/ci.yml`) שרץ בכל שינוי ב-`app/`, ב-`backup/` או בקבצי ה-workflow. הוא בודק את הקוד, מריץ את הבדיקות, בונה את שלושת ה-images (backend, frontend וגיבוי), דוחף אותם ל-ECR עם תג SHA, ומעדכן את התג בריפו `gitops-eventhub`.

---

## הזרימה

```
PR ל-main               push ל-main (אחרי מיזוג)
    │                          │
    ▼                          ▼
Code Check  ──►  Run Tests  ──►  Build & Push  ──►  עדכון ריפו GitOps
(node --check)   (Jest, 9)       (ECR, תג SHA)       (PR אוטומטי + מיזוג)
```

- ב-**Pull Request** רצים רק Code Check ו-Run Tests. ה-job של Build מדולג (`if: github.event_name == 'push'`), כדי ש-PR לא ידחוף images ל-ECR.
- אחרי **מיזוג ל-`main`** רצים כל השלבים.
- כל job תלוי בקודם (`needs`): קוד עם שגיאה לא מגיע לבדיקות, ובדיקה שנכשלה לא מגיעה ל-build.

---

## ה-jobs

### 1. Code Check
מריץ `node --check` על כל קבצי ה-JavaScript של ה-backend ומוודא שאין שגיאות תחביר.

### 2. Run Tests
מריץ 9 בדיקות Jest (`npm test`) מול MongoDB בזיכרון, ללא תלות ב-DB חיצוני.

### 3. Build & Push Images
- מתחבר ל-AWS (`configure-aws-credentials`) ול-ECR (`amazon-ecr-login`)
- בונה image לכל שירות (`eventhub-backend`, `eventhub-frontend`, `eventhub-backup`) ודוחף ל-ECR ב-`eu-north-1`
- **התג הוא ה-commit SHA בלבד. אין תג `latest`.**

```
<account>.dkr.ecr.eu-north-1.amazonaws.com/eventhub-backend:<commit-sha>
<account>.dkr.ecr.eu-north-1.amazonaws.com/eventhub-frontend:<commit-sha>
```

כתובת ה-registry נלקחת מהפלט של שלב ה-login (`steps.ecr.outputs.registry`), בלי ערך קשיח.

**למה SHA ולא `latest`?** `latest` משתנה כל הזמן ואי אפשר לדעת איזה קוד מאחוריו. תג SHA מצביע על commit אחד מדויק, ולכן אפשר לדעת מה רץ ולחזור לגרסה קודמת.

### 4. עדכון תג בריפו GitOps
השלב האחרון ב-job של Build:
1. משכפל את `gitops-eventhub`
2. מחליף בקבצי `kubernetes/backend.yml`, `kubernetes/frontend.yml` ו-`kubernetes/cronjob.yml` את שורת `image:` לתג החדש
3. אם התג כבר מעודכן, מסיים בלי commit
4. אחרת פותח ענף `update-image-<sha>`, עושה commit, פותח PR וממזג אותו

ב-`main` של ריפו ה-GitOps יש הגנה (חובה PR), ולכן ה-pipeline עובד דרך PR ולא דוחף ישירות.

---

## Secrets ב-GitHub (`app-eventhub` ← Settings ← Secrets and variables ← Actions)

| Secret | שימוש |
|--------|-------|
| `AWS_ACCESS_KEY_ID` | התחברות ל-AWS (משתמש `github-actions-deploy`, הרשאת ECR PowerUser) |
| `AWS_SECRET_ACCESS_KEY` | המפתח הסודי של אותו משתמש |
| `GITOPS_TOKEN` | Fine-grained token עם הרשאות Contents ו-Pull requests (Read and write) לריפו `gitops-eventhub` בלבד |

> **שים לב:** הטוקן `GITOPS_TOKEN` הוגדר ללא תאריך תפוגה. אם יוגדר לו תפוגה, צריך לחדש אותו (Regenerate token) ולעדכן את ה-secret, אחרת שלב עדכון ה-GitOps ייכשל.

---

## Jenkins

ה-pipeline של הפרויקט הוא GitHub Actions בלבד (הדרישה מאפשרת Jenkinsfile **או** GitHub Actions). ה-Jenkinsfile הישן, ששלח images ל-DockerHub, הוסר כדי שלא יהיו שני pipelines סותרים.

שרת Jenkins עצמו (`eventhub-jenkins`) עדיין מוקם ב-Terraform ומותקן ב-Ansible כ-Docker container על פורט 8080, אך אינו משמש כרגע ל-CI.

---

## בדיקה

אחרי מיזוג ל-`main`:
1. בלשונית **Actions** שלושת ה-jobs ירוקים
2. ב-ECR יש image עם תג ה-SHA של המיזוג:
```bash
aws ecr list-images --repository-name eventhub-backend --region eu-north-1
```
3. בריפו `gitops-eventhub` נמצא PR ממוזג בשם `ci: update eventhub images to <sha>`
