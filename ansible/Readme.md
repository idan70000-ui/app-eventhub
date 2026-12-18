# שלב 6 — Ansible (feature/ansible)

## מה עשינו

כתבנו Ansible playbook עם 3 roles שמגדיר את שרת ה-EC2 (שנוצר בTerraform) מאפס — מתקין Docker ו-k3s ומכין אותו להרצת האפליקציה.

---

## איך זה עובד

Ansible מתחבר לשרת דרך SSH ומריץ את הtasks בסדר:

```
playbook.yml
   ├── role: common   → עדכון + חבילות בסיסיות
   ├── role: docker   → התקנת Docker CE
   └── role: k3s      → התקנת k3s + kubeconfig
```

---

## מה כל Role עושה

### common
- מעדכן את apt cache
- מתקין: `curl`, `git`, `wget`, `unzip`

### docker
- מוסיף את Docker GPG key ו-repository הרשמי
- מתקין: `docker-ce`, `docker-ce-cli`, `containerd.io`, `docker-compose-plugin`
- מוסיף את user `ubuntu` לgroup `docker` (כדי להריץ docker ללא sudo)
- מפעיל ומגדיר Docker לעלות אוטומטית עם השרת

### k3s
- מריץ את הinstall script הרשמי של k3s (`curl -sfL https://get.k3s.io | sh -`)
- מפעיל ומגדיר k3s לעלות אוטומטית עם השרת
- מעתיק את ה-kubeconfig ל-`~/.kube/config` עם הרשאות נכונות

---

## שימוש

```bash
# 1. עדכן את ה-IP של השרת (מ-terraform output ec2_public_ip)
nano ansible/inventory.ini

# 2. בדיקת חיבור
ansible -i ansible/inventory.ini app_servers -m ping

# 3. הגדרת השרת
ansible-playbook -i ansible/inventory.ini ansible/playbook.yml
```

---

## קשר לשאר הפרויקט

```
Terraform → יוצר EC2
    │
    └── Ansible → מגדיר Docker + k3s על ה-EC2
                       │
                       └── kubectl apply -f kubernetes/ → מריץ את האפליקציה
```

Terraform ו-Ansible עובדים על שכבות שונות:
- **Terraform** — מקים את התשתית ב-AWS (חומרה ורשת)
- **Ansible** — מגדיר את תוכנה על השרת שנוצר
