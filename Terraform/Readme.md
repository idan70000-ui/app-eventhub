# שלב 5 — Terraform AWS (feature/terraform)

## מה עשינו

כתבנו קוד Terraform שמקים תשתית AWS מלאה לפרויקט — VPC, שרת EC2 לk3s, ECR לimages, S3 לbackups, ו-IAM Role עם הרשאות.
כל התשתית מוגדרת כקוד ואפשר להרים ולמחוק אותה בפקודה אחת.

---

## מה נוצר ב-AWS

### רשת
- **VPC** — רשת פרטית עם CIDR 10.0.0.0/16
- **Public Subnet** — 10.0.1.0/24, IP ציבורי אוטומטי
- **Internet Gateway** — מחבר את ה-VPC לאינטרנט
- **Route Table** — מנתב את כל הtraffic (0.0.0.0/0) דרך ה-IGW

### אבטחה
- **Security Group** — פורטים פתוחים: 22 (SSH), 80 (HTTP), 30081 (k8s NodePort)

### שרת
- **EC2 t3.medium** — שרת לhosta את k3s ו-Jenkins
- מחובר ל-IAM Role עם הרשאות ECR + S3

### Storage ו-Registry
- **S3 Bucket** — לאחסון backups (עם suffix רנדומלי למניעת collision)
- **ECR** × 2 — registry לimages של backend ו-frontend

### הרשאות
- **IAM Role** — מאפשר לEC2 לדחוף images לECR ולכתוב לS3 ללא credentials ידניים
- **IAM Instance Profile** — מחבר את ה-Role לשרת

---

## קבצים

| קובץ | תיאור |
|------|-------|
| `main.tf` | כל המשאבים |
| `variables.tf` | פרמטרים: region, ami, instance_type, key_name |
| `outputs.tf` | תוצאות: IP, ECR URLs, S3 bucket name |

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
terraform output ec2_public_ip    # IP של השרת
terraform output ecr_backend_url  # URL לdocker push
```
