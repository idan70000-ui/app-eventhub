# EventHub — פרויקט סיום DevOps

מערכת הרשמה לאירועים שנבנתה כפרויקט סיום לקורס DevOps.
הפרויקט מכסה את כל שלבי ה-DevOps: פיתוח, containerization, CI/CD, Kubernetes, Infrastructure as Code וניהול שרתים.

---

## מה בנינו

אפליקציית web לניהול אירועים — משתמשים יכולים לצפות באירועים, ליצור אירועים חדשים, להירשם אליהם ולמחוק אירועים.

**Stack:** Node.js + Express, MongoDB, nginx, Docker, Kubernetes (k3s), GitHub Actions (CI), ECR, GitOps (ArgoCD), Terraform (AWS eu-north-1), Ansible

**שני ריפואים:**
- `app-eventhub` (הריפו הזה) — קוד האפליקציה, Terraform, Ansible, CI וגיבוי
- [`gitops-eventhub`](https://github.com/idan70000-ui/gitops-eventhub) — ה-manifests של Kubernetes ו-ArgoCD Application. ה-CI מעדכן בו אוטומטית את תג ה-image

---

## שלבי הפרויקט

### שלב 1 — App (`feature/app`)
בנינו שרת Express עם 6 endpoints (events CRUD + register + attendees + delete), חיבור MongoDB דרך Mongoose, ו-frontend בHTML עם UI בעברית. הכל עולה עם `docker compose up`.

### שלב 2 — Docker (`feature/docker`)
יצרנו Dockerfile לbackend (node:22-alpine, non-root user) ולfrontend (nginx:alpine, פורט 8080). docker-compose עם 3 שירותים: mongo, backend, frontend.

### שלב 3 — CI (`feature/ci`)
Pipeline ב-GitHub Actions: בדיקת קוד ← בדיקות Jest ← בניית images ← דחיפה ל-ECR עם תג commit SHA (בלי `latest`) ← עדכון התג בריפו `gitops-eventhub` דרך PR אוטומטי. ב-Pull Request רצות רק הבדיקות; ב-push ל-`main` רץ הכל. הסיסמאות והמפתחות ב-GitHub Secrets בלבד. פרטים ב-`CI/Readme.md`.

**גיבוי (`backup/`):** סקריפט Node.js שמגבה את MongoDB (`mongodump`), דוחס, מעלה ל-S3 עם תאריך בשם הקובץ ושומר רק את 7 הגיבויים האחרונים. נבדק מול S3 אמיתי. פרטים ב-`backup/Readme.md`.

### שלב 4 — Kubernetes (`feature/kubernetes`)
Manifests לכל שירות: Deployment + Service, PVC ל-MongoDB, ConfigMap, Secret, Ingress (Traefik), liveness/readiness probes על `/health`, ו-requests/limits. הגיבוי היומי רץ כ-**CronJob**. ה-manifests נמצאים בריפו `gitops-eventhub` (תיקיית `kubernetes/`), ו-**ArgoCD** (Application עם סנכרון אוטומטי ו-self-heal) מחיל אותם על ה-cluster.

### שלב 5 — Terraform (`feature/terraform`)
תשתית ב-AWS (eu-north-1): VPC + Subnet + IGW + Security Group, שני EC2 (k3s + Jenkins), ECR (backend, frontend, backup), S3 לbackups, IAM Role לשרת ה-k3s, Key Pair. בלי ערכים קשיחים: הכול דרך `variables.tf` ו-`outputs.tf`.

### שלב 6 — Ansible (`feature/ansible`)
Playbook עם 6 roles שמגדיר שני שרתים מאפס: common, docker, k3s, ecr_credentials, argocd, jenkins. אחרי ההרצה ArgoCD מותקן ופורס את האפליקציה מריפו ה-GitOps. ה-inventory נוצר אוטומטית מ-outputs של Terraform דרך `generate_inventory.sh`.

### שלב 7 — Tests (`feature/tests`)
11 בדיקות Jest ל-API עם in-memory MongoDB, בדיקה לפחות לכל endpoint. רצות ב-CI לפני כל build.

---

## ארכיטקטורה

**תיאור קצר:** מפתח דוחף קוד דרך Pull Request ל-`main` ב-GitHub. ה-CI בודק, בונה שלושה images, ודוחף אותם ל-ECR עם תג commit SHA, ואז מעדכן את התג בריפו ה-GitOps. ArgoCD, שרץ על שרת ה-k3s ב-AWS, רואה את השינוי בריפו ומסנכרן אותו ל-cluster. המשתמש נכנס דרך Ingress (פורט 80) ל-frontend (nginx), שמעביר את בקשות ה-API ל-backend, שמחובר ל-MongoDB. CronJob מגבה את ה-MongoDB ל-S3 כל יום.

```mermaid
flowchart LR
  Dev(["מפתח"]) -->|"PR ומיזוג"| GH["app-eventhub (GitHub)"]
  GH -->|"GitHub Actions CI"| ECR[("ECR: backend, frontend, backup<br/>תג = commit SHA")]
  GH -->|"PR אוטומטי: עדכון תג"| GO["gitops-eventhub (GitHub)"]
  subgraph AWS ["AWS eu-north-1 (Terraform + Ansible)"]
    direction TB
    subgraph K3S ["EC2 k3s"]
      ARGO["ArgoCD"] -->|"sync + self-heal"| APP
      subgraph APP ["namespace default"]
        ING["Ingress :80"] --> FE["frontend (nginx)"] --> BE["backend x2"] --> DB[("MongoDB + PVC")]
        CJ["CronJob גיבוי 02:00"]
      end
    end
    JEN["EC2 Jenkins :8080"]
    S3[("S3 גיבויים, 7 אחרונים")]
  end
  GO -->|"ArgoCD בודק כל כמה דקות"| ARGO
  ECR -->|"משיכת images דרך IAM Role"| K3S
  CJ -->|"mongodump והעלאה"| S3
  User(["משתמש"]) -->|"http :80"| ING
```

| רכיב | כתובת / מיקום |
|---|---|
| האתר | `http://51.21.199.165` |
| שרת k3s (EC2) | `51.21.199.165` |
| שרת Jenkins (EC2) | `13.60.167.52:8080` |
| דלי גיבויים | `s3://eventhub-backups-idannadler/mongodb/` |

---

## פורטים פתוחים ולמה

הפורטים נפתחים ב-Security Group אחד ב-`Terraform/main.tf` (הכתובות המורשות נקבעות ב-`allowed_cidr_blocks`, ברירת המחדל פתוחה לכולם). כל התעבורה היוצאת מותרת.

| פורט | שימוש | למה פתוח |
|---|---|---|
| **22** (SSH) | גישה לשרתים | ניהול, ו-Ansible מתחבר דרכו |
| **80** (HTTP) | האתר דרך ה-Ingress (Traefik) | נקודת הכניסה של המשתמשים |
| **8080** | Jenkins | ממשק הניהול של שרת ה-Jenkins |
| **30081** | NodePort של ה-frontend | גישה ישירה ל-frontend, לעקיפת ה-Ingress (בדיקות) |

**מה בכוונה סגור:** ה-API של Kubernetes (6443), MongoDB (27017) וה-backend (3000) נגישים רק מתוך ה-cluster. את ממשק ArgoCD לא חושפים: נכנסים אליו דרך מנהרת SSH (`ssh -L 8443:localhost:8443 ...` ו-`kubectl port-forward -n argocd svc/argocd-server 8443:443`).

**מקומית (`docker compose`):** frontend על `8081`, backend על `3005`.

---

## איך ה-pipeline עובד

**CI** (GitHub Actions, `.github/workflows/ci.yml`, פירוט ב-`CI/Readme.md`) רץ על שינויים ב-`app/`, ב-`backup/` ובקבצי ה-workflow.

| # | שלב | מה קורה | מתי רץ |
|---|---|---|---|
| 1 | **Code Check** | בדיקת תחביר (`node --check`) לכל קבצי ה-backend | PR ו-push |
| 2 | **Run Tests** | `npm install` ו-`npm test`: 11 בדיקות Jest ל-API, על MongoDB בזיכרון | PR ו-push |
| 3 | **Build & Push** | התחברות ל-AWS (מ-GitHub Secrets) ול-ECR, בניית 3 images ודחיפתם עם תג **commit SHA** (בלי `latest`) | **push ל-`main` בלבד** |
| 4 | **Update GitOps** | שכפול ריפו ה-GitOps (עם `GITOPS_TOKEN`), החלפת תג ה-image ב-`backend.yml`, `frontend.yml`, `cronjob.yml`, פתיחת PR ומיזוג אוטומטי | **push ל-`main` בלבד** |

**CD (ArgoCD):**

5. ArgoCD בודק את ריפו ה-GitOps, מזהה את ה-commit החדש ומסנכרן אותו ל-cluster (עדכון הדרגתי של ה-pods).
6. **self-heal:** כל שינוי ידני ב-cluster (למשל `kubectl scale`) מוחזר אוטומטית למה שכתוב ב-git. בדקנו: הקטנת ה-backend ל-replica אחד חזרה ל-2 תוך שניות.

**סודות:** `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY` ו-`GITOPS_TOKEN` נמצאים רק ב-GitHub Secrets, ואף פעם לא בקוד.

**גיבוי:** ה-CronJob `mongo-backup` רץ כל יום ב-02:00 (UTC): `mongodump`, דחיסה, העלאה ל-S3 עם תאריך בשם הקובץ, ושמירה של 7 הגיבויים האחרונים בלבד.

---

## מבנה הפרויקט

```
app-eventhub/
├── app/                    # שלב 1+2+7
│   ├── backend/            # Node.js API
│   ├── frontend/           # nginx + HTML
│   └── docker-compose.yml
├── .github/workflows/      # שלב 3 — GitHub Actions CI
├── CI/                     # שלב 3 — תיעוד ה-pipeline
├── backup/                 # שלב 3 — גיבוי MongoDB ל-S3 (Node.js)
├── Terraform/              # שלב 5 — AWS infrastructure
│   ├── main.tf
│   ├── variables.tf
│   └── outputs.tf
├── ansible/                # שלב 6 — server configuration
│   ├── generate_inventory.sh
│   ├── inventory.ini       # נוצר אוטומטית, לא נשמר ב-git
│   ├── playbook.yml
│   └── roles/
│       ├── common/
│       ├── docker/
│       ├── k3s/
│       ├── ecr_credentials/   # גישת ה-k3s ל-ECR דרך ה-IAM Role
│       ├── argocd/            # התקנת ArgoCD + ה-Application
│       └── jenkins/
└── README.md
```

ה-manifests של Kubernetes נמצאים בריפו `gitops-eventhub`.

---

## Deploy מאפס ב-AWS

**דרישות מקדימות:** חשבון AWS עם `aws configure`, Terraform, WSL עם Ansible, וזוג מפתחות (`ssh-keygen -t rsa -b 4096 -f eventhub-key`; ה-`.pub` נכנס ל-`Terraform/`, והמפתח הפרטי נשאר מחוץ ל-git ב-`~/.ssh/eventhub-key.pem`).

```bash
# 1. תשתית AWS: VPC, 2 שרתים, ECR, S3, IAM Role, Key Pair
cd Terraform
terraform init
terraform apply

# 2. inventory נבנה מה-outputs של Terraform
cd ../ansible
bash generate_inventory.sh

# 3. הכנת השרתים: Docker, k3s, גישה ל-ECR, ArgoCD (+ Application), Jenkins
ansible-playbook -i inventory.ini playbook.yml
```

**אחרי ה-playbook:** ArgoCD פורס את האפליקציה לבד מריפו ה-GitOps, בלי `kubectl apply` ידני. ה-repositories ב-ECR נוצרים ריקים, ולכן יש לדחוף commit ל-`main` שמשנה קבצים ב-`app/`, ב-`backup/` או ב-`.github/workflows/` (זה מפעיל את ה-CI, שבונה את ה-images ומעדכן את התגים), ורק אז ה-pods מתחילים לרוץ.

**הגדרה חד-פעמית ב-GitHub Secrets:** `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY` (משתמש עם הרשאות ECR) ו-`GITOPS_TOKEN` (token עם הרשאה לריפו ה-GitOps).

**בדיקה:** `http://<ec2_k3s_ip>` מציג את האתר, ו-`/health` מחזיר `ok`.

**מחיקת הכול:** `terraform destroy` (שימו לב: זה מוחק גם את ה-MongoDB ואת הנתונים שבו).

---

## הרצה מקומית

```bash
cd app
docker compose up -d
# Frontend: http://localhost:8081
# Backend:  http://localhost:3005
```

## הרצת בדיקות

```bash
cd app/backend
npm install && npm test
```

## הרצת גיבוי

```bash
cd backup
npm install && npm test   # בדיקות יחידה
# הרצה: ראו backup/Readme.md (משתני סביבה MONGO_URI, S3_BUCKET)
```

---

## עלות ב-AWS

הנתונים מ-AWS Cost Explorer, לתקופה **20.12.2026 עד 1.1.2027** (13 ימים, מאז שהשרתים הוקמו), לפני מס. בחשבון רץ גם שירות ישן שאינו חלק מהפרויקט (אשכול ECS בשם `cloud-images-cluster`), ועלותו **לא נכללת** בטבלה.

| רכיב | עלות משוערת |
|---|---|
| 2 שרתי EC2 מסוג t3.medium (k3s + Jenkins), רצים 24/7 | כ-23.4$ |
| כתובות IPv4 ציבוריות (2) | כ-2.8$ |
| דיסקים (EBS) | כ-0.6$ |
| ECR, S3 | פחות מ-0.1$ |
| **סך הכול עד היום** | **כ-27$** |

**קצב שוטף:** כ-2.4$ ליום, כלומר כ-72$ לחודש אם השרתים רצים כל הזמן. כמעט כל העלות היא שני שרתי ה-EC2, ולכן `terraform destroy` כשלא עובדים על הפרויקט עוצר אותה.

---

## מי עשה מה

הפרויקט נעשה על ידי **עידן יצחק נדלר**: כל השלבים, מהאפליקציה ועד ה-CD: האפליקציה והבדיקות, ה-Docker, ה-CI וסקריפט הגיבוי, Kubernetes ו-ArgoCD, Terraform ו-Ansible, והתיעוד.
