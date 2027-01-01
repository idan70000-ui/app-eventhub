# שלב 5 — Terraform AWS (feature/terraform)

## מה עשינו

כתבנו קוד Terraform שמקים תשתית AWS מלאה לפרויקט — VPC, שני שרתי EC2 (k3s ו-Jenkins), שלושה ECR repositories לimages, S3 לbackups, ו-IAM Role עם הרשאות.
כל התשתית מוגדרת כקוד ואפשר להרים ולמחוק אותה בפקודה אחת.

> ה-region הוא `eu-north-1` (סטוקהולם), והוא ברירת מחדל ב-`variables.tf`.

---

## מה נוצר ב-AWS

### רשת
- **VPC** — רשת פרטית (`vpc_cidr`, ברירת מחדל 10.0.0.0/16)
- **Public Subnet** — `subnet_cidr` (ברירת מחדל 10.0.1.0/24), IP ציבורי אוטומטי
- **Internet Gateway** — מחבר את ה-VPC לאינטרנט
- **Route Table** — מנתב את כל הtraffic (0.0.0.0/0) דרך ה-IGW

### אבטחה
- **Security Group** — פורטים פתוחים: 22 (SSH), 80 (HTTP), 8080 (Jenkins), 30081 (k8s NodePort). הכתובות המורשות נקבעות ב-`allowed_cidr_blocks` (ברירת מחדל: הכל)

### שרתים
- **EC2 k3s** (`eventhub-k3s`, t3.medium) — מריץ את k3s והאפליקציה. מחובר ל-IAM Role עם הרשאות ECR + S3. דיסק של `k3s_volume_size` GB (ברירת מחדל 20, במקום 8 כדי שיהיה מקום ל-images ול-ArgoCD). `http_put_response_hop_limit = 2`, כדי ש-pods (CronJob הגיבוי) יוכלו לקרוא את ה-Role של השרת
- **EC2 Jenkins** (`eventhub-jenkins`, t3.medium) — מריץ Jenkins בקונטיינר (מוגדר ב-Ansible). ה-CI של הפרויקט רץ ב-GitHub Actions, לא בו

### Storage ו-Registry
- **S3 Bucket** `eventhub-backups-idannadler` — יעד הגיבויים של MongoDB (ראו `backup/Readme.md`)
- **ECR** × 3 — `eventhub-backend`, `eventhub-frontend` ו-`eventhub-backup` (ה-image של הגיבוי). ה-CI דוחף אליהם images עם תג commit SHA

### Key Pair
- **`aws_key_pair`** — נוצר מקובץ המפתח הציבורי `eventhub-key.pub`, כך שאין צורך ליצור Key Pair ידנית בקונסול
- מפתח חדש: `ssh-keygen -t rsa -b 4096 -f eventhub-key` ← מעבירים את ה-`.pub` לתיקייה זו ושומרים את הפרטי מחוץ ל-git
- אם ה-Key Pair כבר קיים ב-AWS (נוצר ידנית בעבר): `terraform import aws_key_pair.main eventhub-key`

### הרשאות
- **IAM Role** — מצורפות אליו `AmazonEC2ContainerRegistryFullAccess` ו-`AmazonS3FullAccess`, כך ששרת ה-k3s ניגש ל-ECR ול-S3 בלי credentials בקוד
- **IAM Instance Profile** — מחבר את ה-Role לשרת ה-k3s

---

## קבצים

| קובץ | תיאור |
|------|-------|
| `main.tf` | כל המשאבים |
| `variables.tf` | כל הערכים הניתנים לשינוי, עם ברירות מחדל: `aws_region`, `project_name`, `ami_id`, `instance_type`, `key_name`, `public_key_path`, `vpc_cidr`, `subnet_cidr`, `allowed_cidr_blocks`, `backup_bucket_name`, `k3s_volume_size` |
| `eventhub-key.pub` | המפתח **הציבורי** שממנו Terraform יוצר את ה-Key Pair. המפתח הפרטי (`.pem`) נשאר רק אצלך ואף פעם לא ב-git |
| `outputs.tf` | תוצאות: `ec2_k3s_ip`, `ec2_jenkins_ip`, `ecr_backend_url`, `ecr_frontend_url`, `ecr_backup_url`, `s3_bucket_name` |

קבצי המצב (`terraform.tfstate*`) ו-`.terraform/` נשארים מקומיים ואינם נכנסים ל-git.

---

## שימוש

```bash
cd Terraform

terraform init                          # הורדת providers
terraform plan      # תצוגה מקדימה
terraform apply     # הרמת התשתית
terraform destroy   # מחיקת הכל
```

אחרי apply:
```bash
terraform output ec2_k3s_ip       # IP של שרת k3s
terraform output ec2_jenkins_ip   # IP של שרת Jenkins
terraform output ecr_backend_url  # כתובת ה-ECR של ה-backend
```

את אותם outputs קורא `ansible/generate_inventory.sh` כדי לבנות את ה-inventory אוטומטית.
