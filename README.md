# EventHub — פרויקט סיום DevOps

מערכת הרשמה לאירועים שנבנתה כפרויקט סיום לקורס DevOps.
הפרויקט מכסה את כל שלבי ה-DevOps: פיתוח, containerization, CI/CD, Kubernetes, Infrastructure as Code וניהול שרתים.

---

## מה בנינו

אפליקציית web לניהול אירועים — משתמשים יכולים לצפות באירועים, ליצור אירועים חדשים ולהירשם אליהם.

**Stack:** Node.js + Express, MongoDB, nginx, Docker, Kubernetes, Jenkins, GitHub Actions, Terraform (AWS), Ansible

---

## שלבי הפרויקט

### שלב 1 — App (`feature/app`)
> **דרישה:** בניית web ו-API עם מסד הנתונים לפי תיאור המוצר (8 נקודות)

בנינו את האפליקציה: שרת Express עם 5 endpoints (events CRUD + register + attendees), חיבור MongoDB דרך Mongoose, ו-frontend בHTML עם UI בעברית. הכל עולה עם `docker compose up`.

### שלב 2 — Docker (`feature/docker`)
יצרנו Dockerfile לbackend (node:22-alpine, non-root user) ולfrontend (nginx:alpine). הגדרנו docker-compose עם 3 שירותים: mongo, backend (port 3005), frontend (port 8081).

### שלב 3 — CI (`feature/ci`)
הגדרנו שני pipelines אוטומטיים:
- **GitHub Actions** — מופעל בכל push שמשנה קבצים ב-`app/`, בונה ומעלה images לDockerHub עם tag של commit SHA
- **Jenkins** — Poll SCM כל 2 דקות, שני stages מקבילים לbuild של backend ו-frontend

### שלב 4 — Kubernetes (`feature/kubernetes`)
כתבנו manifest קבצים לכל שירות: Deployment + Service לbackend (ClusterIP) ולfrontend (NodePort 30081), PVC + Deployment + Service ל-MongoDB, ConfigMap ו-Secret. הגדרנו liveness/readiness probes ו-resource limits לכל container.

### שלב 5 — Terraform (`feature/terraform`)
כתבנו קוד Terraform שמקים ב-AWS: VPC + Subnet + IGW + Route Table, Security Group, EC2 t3.medium לk3s, שני ECR repositories, S3 bucket לbackups, ו-IAM Role עם הרשאות ECR+S3 לשרת.

### שלב 6 — Ansible (`feature/ansible`)
כתבנו playbook עם 3 roles שמגדיר את שרת ה-EC2: `common` (packages בסיסיים), `docker` (Docker CE + Compose), `k3s` (k3s cluster + kubeconfig). מריצים אחרי שTerraform הקים את השרת.

### שלב 7 — Tests (`feature/tests`)
> **דרישה:** בדיקות ל-API — לפחות בדיקה לכל endpoint (3 נקודות)
> הפרויקט ב-Node.js → משתמשים ב-**Jest** במקום pytest (אושר על ידי המרצה)

כתבנו 9 בדיקות Jest לכל ה-endpoints עם in-memory MongoDB (ללא תלות ב-DB חיצוני). הבדיקות רצות ב-CI ומוודאות שהAPI עובד לפני כל build.

---

## ארכיטקטורה

```
Developer
    │
    │  git push → feature/* → main
    ▼
GitHub
    ├── Actions CI → build images → DockerHub (tagged: latest + SHA)
    └── Jenkins CI → build images → DockerHub (parallel stages)

AWS (Terraform)
    ├── VPC + Subnet + IGW + Security Group
    ├── EC2 t3.medium
    │       └── Ansible: Docker + k3s
    │               └── kubectl apply -f kubernetes/
    │                       ├── backend  (2 replicas)
    │                       ├── frontend (2 replicas, NodePort 30081)
    │                       └── MongoDB  (PVC 1Gi)
    ├── ECR (backend + frontend images)
    └── S3 (backups)
```

---

## מבנה הפרויקט

```
Final-project-DevOps/
├── app/                    # שלב 1+2+7
│   ├── Readme.md
│   ├── backend/
│   │   ├── app.js
│   │   ├── db.js
│   │   ├── package.json
│   │   ├── Dockerfile
│   │   └── tests/app.test.js
│   ├── frontend/
│   │   ├── index.html
│   │   └── Dockerfile
│   └── docker-compose.yml
├── CI/                     # שלב 3
│   ├── Readme.md
│   └── Jenkinsfile
├── kubernetes/             # שלב 4
│   ├── Readme.md
│   ├── backend.yml
│   ├── frontend.yml
│   ├── mongo.yml
│   ├── configmap.yml
│   └── secret.yml
├── Terraform/              # שלב 5
│   ├── Readme.md
│   ├── main.tf
│   ├── variables.tf
│   └── outputs.tf
├── ansible/                # שלב 6
│   ├── Readme.md
│   ├── inventory.ini
│   ├── playbook.yml
│   └── roles/
│       ├── common/
│       ├── docker/
│       └── k3s/
└── .github/workflows/ci.yml
```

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

## Deploy לAWS

```bash
# תשתית
cd Terraform && terraform apply -var="key_name=my-key"

# הגדרת שרת
ansible-playbook -i ansible/inventory.ini ansible/playbook.yml

# deploy
kubectl apply -f kubernetes/
```
