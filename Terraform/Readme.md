# שלב 5 — Terraform AWS (feature/terraform)

## מה עשינו

כתבנו קוד Terraform שמקים תשתית AWS מלאה לפרויקט — VPC, שני שרתי EC2 (k3s ו-Jenkins), שני ECR repositories לimages, S3 לbackups, ו-IAM Role עם הרשאות.
כל התשתית מוגדרת כקוד ואפשר להרים ולמחוק אותה בפקודה אחת.

> ה-region הוא `eu-north-1` (סטוקהולם), והוא ברירת מחדל ב-`variables.tf`.

---

## מה נוצר ב-AWS

### רשת
- **VPC** — רשת פרטית עם CIDR 10.0.0.0/16
- **Public Subnet** — 10.0.1.0/24, IP ציבורי אוטומטי
- **Internet Gateway** — מחבר את ה-VPC לאינטרנט
- **Route Table** — מנתב את כל הtraffic (0.0.0.0/0) דרך ה-IGW

### אבטחה
- **Security Group** — פורטים פתוחים: 22 (SSH), 80 (HTTP), 8080 (Jenkins), 30081 (k8s NodePort)

### שרתים
- **EC2 k3s** (`eventhub-k3s`, t3.medium) — מריץ את k3s והאפליקציה. מחובר ל-IAM Role עם הרשאות ECR + S3
- **EC2 Jenkins** (`eventhub-jenkins`, t3.medium) — מריץ Jenkins בקונטיינר (מוגדר ב-Ansible). ה-CI של הפרויקט רץ ב-GitHub Actions, לא בו

### Storage ו-Registry
- **S3 Bucket** `eventhub-backups-idannadler` — יעד הגיבויים של MongoDB (ראו `backup/Readme.md`)
- **ECR** × 2 — `eventhub-backend` ו-`eventhub-frontend`. ה-CI דוחף אליהם images עם תג commit SHA

### הרשאות
- **IAM Role** — מצורפות אליו `AmazonEC2ContainerRegistryFullAccess` ו-`AmazonS3FullAccess`, כך ששרת ה-k3s ניגש ל-ECR ול-S3 בלי credentials בקוד
- **IAM Instance Profile** — מחבר את ה-Role לשרת ה-k3s

---

## קבצים

| קובץ | תיאור |
|------|-------|
| `main.tf` | כל המשאבים |
| `variables.tf` | פרמטרים: aws_region, project_name, ami_id, instance_type, key_name (ללא ערך ברירת מחדל — חובה להעביר) |
| `outputs.tf` | תוצאות: `ec2_k3s_ip`, `ec2_jenkins_ip`, `ecr_backend_url`, `ecr_frontend_url`, `s3_bucket_name` |

קבצי המצב (`terraform.tfstate*`) ו-`.terraform/` נשארים מקומיים ואינם נכנסים ל-git.

---

## שימוש

```bash
cd Terraform

terraform init                          # הורדת providers
terraform plan -var="key_name=my-key"   # תצוגה מקדימה
terraform apply -var="key_name=my-key"  # הרמת התשתית
terraform destroy -var="key_name=my-key" # מחיקת הכל
```

אחרי apply:
```bash
terraform output ec2_k3s_ip       # IP של שרת k3s
terraform output ec2_jenkins_ip   # IP של שרת Jenkins
terraform output ecr_backend_url  # כתובת ה-ECR של ה-backend
```

את אותם outputs קורא `ansible/generate_inventory.sh` כדי לבנות את ה-inventory אוטומטית.
