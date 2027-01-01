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
Manifests לכל שירות: Deployment + Service, PVC ל-MongoDB, ConfigMap, Secret, liveness/readiness probes ו-resource limits. ה-manifests נמצאים בריפו `gitops-eventhub` (תיקיית `kubernetes/`).

### שלב 5 — Terraform (`feature/terraform`)
תשתית ב-AWS (eu-north-1): VPC + Subnet + IGW + Security Group, שני EC2 (k3s + Jenkins), ECR (backend + frontend), S3 לbackups, IAM Role לשרת ה-k3s.

### שלב 6 — Ansible (`feature/ansible`)
Playbook עם 6 roles שמגדיר שני שרתים מאפס: common, docker, k3s, ecr_credentials, argocd, jenkins. אחרי ההרצה ArgoCD מותקן ופורס את האפליקציה מריפו ה-GitOps. ה-inventory נוצר אוטומטית מ-outputs של Terraform דרך `generate_inventory.sh`.

### שלב 7 — Tests (`feature/tests`)
11 בדיקות Jest ל-API עם in-memory MongoDB, בדיקה לפחות לכל endpoint. רצות ב-CI לפני כל build.

---

## ארכיטקטורה

```
Developer
    │
    │  git push → feature/* → PR → main
    ▼
GitHub
    └── Actions CI → code check → tests → build images → ECR (tag = commit SHA)
                                              └── PR אוטומטי ב-gitops-eventhub (עדכון התג)

gitops-eventhub
    ├── kubernetes/       (manifests: backend, frontend, mongo, ingress, cronjob הגיבוי, configmap, secret)
    └── argocd/application.yaml   (ArgoCD Application: סנכרון אוטומטי + self-heal)

AWS eu-north-1 (Terraform)
    ├── EC2 k3s (51.21.199.165)
    │       └── Ansible: Docker + k3s + גישה ל-ECR + ArgoCD
    │               └── ArgoCD פורס: backend (3000), frontend (Ingress, פורט 80), MongoDB (PVC 1Gi), CronJob גיבוי
    ├── EC2 Jenkins (13.60.167.52)
    │       └── Ansible: Docker + Jenkins container (port 8080)
    ├── ECR (backend, frontend ו-backup images)
    └── S3 eventhub-backups-idannadler  ← backup/backup.js
```

> **מצב נוכחי:** כל השרשרת עובדת: CI בונה images ל-ECR ומעדכן את ה-GitOps, ו-ArgoCD (מותקן על ה-k3s) מסנכרן אוטומטית את האפליקציה מהריפו, עם self-heal. הגיבוי היומי רץ כ-CronJob ומעלה ל-S3.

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
│       └── jenkins/
└── README.md
```

ה-manifests של Kubernetes נמצאים בריפו `gitops-eventhub`.

---

## Deploy מאפס

```bash
# 1. תשתית AWS
cd Terraform
terraform apply   # יוצר גם את ה-Key Pair מהקובץ eventhub-key.pub

# 2. עדכון inventory מ-Terraform outputs
cd ../ansible
bash generate_inventory.sh

# 3. הגדרת שרתים
ansible-playbook -i inventory.ini playbook.yml

# 4. deploy האפליקציה — ה-manifests בריפו gitops-eventhub
git clone https://github.com/idan70000-ui/gitops-eventhub.git
kubectl apply -f gitops-eventhub/kubernetes/
```

> אחרי התקנת ArgoCD, שלב 4 יתבצע אוטומטית מ-`gitops-eventhub/argocd/application.yaml`.
> ה-images ב-ECR פרטיים, ולכן ה-k3s צריך הרשאת משיכה מ-ECR לפני שה-pods יעלו.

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
