# EventHub — פרויקט סיום DevOps

מערכת הרשמה לאירועים שנבנתה כפרויקט סיום לקורס DevOps.
הפרויקט מכסה את כל שלבי ה-DevOps: פיתוח, containerization, CI/CD, Kubernetes, Infrastructure as Code וניהול שרתים.

---

## מה בנינו

אפליקציית web לניהול אירועים — משתמשים יכולים לצפות באירועים, ליצור אירועים חדשים, להירשם אליהם ולמחוק אירועים.

**Stack:** Node.js + Express, MongoDB, nginx, Docker, Kubernetes (k3s), Jenkins, GitHub Actions, Terraform (AWS eu-north-1), Ansible

---

## שלבי הפרויקט

### שלב 1 — App (`feature/app`)
בנינו שרת Express עם 6 endpoints (events CRUD + register + attendees + delete), חיבור MongoDB דרך Mongoose, ו-frontend בHTML עם UI בעברית. הכל עולה עם `docker compose up`.

### שלב 2 — Docker (`feature/docker`)
יצרנו Dockerfile לbackend (node:22-alpine, non-root user) ולfrontend (nginx:alpine, פורט 8080). docker-compose עם 3 שירותים: mongo, backend, frontend.

### שלב 3 — CI (`feature/ci`)
Pipeline ב-GitHub Actions: בדיקת קוד ← בדיקות Jest ← בניית images ← דחיפה ל-ECR עם תג commit SHA (בלי `latest`) ← עדכון התג בריפו `gitops-eventhub` דרך PR אוטומטי. פרטים ב-`CI/Readme.md`.

### שלב 4 — Kubernetes (`feature/kubernetes`)
Manifests לכל שירות: Deployment + Service, PVC ל-MongoDB, ConfigMap, Secret, liveness/readiness probes ו-resource limits.

### שלב 5 — Terraform (`feature/terraform`)
תשתית ב-AWS (eu-north-1): VPC + Subnet + IGW + Security Group, שני EC2 (k3s + Jenkins), ECR (backend + frontend), S3 לbackups, IAM Role לשרתים.

### שלב 6 — Ansible (`feature/ansible`)
Playbook עם 4 roles שמגדיר שני שרתים מאפס: common, docker, k3s, jenkins. ה-inventory נוצר אוטומטית מ-outputs של Terraform דרך `generate_inventory.sh`.

### שלב 7 — Tests (`feature/tests`)
9 בדיקות Jest לכל ה-endpoints עם in-memory MongoDB. רצות ב-CI לפני כל build.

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

AWS eu-north-1 (Terraform)
    ├── EC2 k3s (51.21.199.165)
    │       └── Ansible: Docker + k3s
    │               └── kubectl apply -f kubernetes/
    │                       ├── backend  (port 3000)
    │                       ├── frontend (NodePort 30081)
    │                       └── MongoDB  (PVC 1Gi)
    ├── EC2 Jenkins (13.60.167.52)
    │       └── Ansible: Docker + Jenkins container (port 8080)
    ├── ECR (backend + frontend images)
    └── S3 eventhub-backups-idannadler
```

---

## מבנה הפרויקט

```
app-eventhub/
├── app/                    # שלב 1+2+7
│   ├── backend/            # Node.js API
│   ├── frontend/           # nginx + HTML
│   └── docker-compose.yml
├── .github/workflows/      # שלב 3 — GitHub Actions CI
├── Terraform/              # שלב 5 — AWS infrastructure
│   ├── main.tf
│   ├── variables.tf
│   └── outputs.tf
├── ansible/                # שלב 6 — server configuration
│   ├── generate_inventory.sh
│   ├── inventory.ini
│   ├── playbook.yml
│   └── roles/
│       ├── common/
│       ├── docker/
│       ├── k3s/
│       └── jenkins/
└── kubernetes/             # שלב 4 — k8s manifests
```

---

## Deploy מאפס

```bash
# 1. תשתית AWS
cd Terraform
terraform apply -var="key_name=eventhub-key"

# 2. עדכון inventory מ-Terraform outputs
cd ../ansible
bash generate_inventory.sh

# 3. הגדרת שרתים
ansible-playbook -i inventory.ini playbook.yml

# 4. deploy האפליקציה
kubectl apply -f kubernetes/
```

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
