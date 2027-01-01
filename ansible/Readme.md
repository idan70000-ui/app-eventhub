# שלב 2 (Ansible) — ניהול שרתים

## מה עשינו

כתבנו Ansible playbook עם 6 roles שמגדיר שני שרתי EC2 (שנוצרו ב-Terraform) מאפס — k3s server ו-Jenkins server. בשרת ה-k3s הוא מגיע עד לאפליקציה רצה: מתקין את k3s, מאפשר לו למשוך images מ-ECR, ומתקין את ArgoCD שפורס את האפליקציה מריפו ה-GitOps.

---

## איך זה עובד

Ansible רץ מתוך WSL (Ubuntu). הדרישות: המפתח הפרטי ב-`~/.ssh/eventhub-key.pem` (ההרשאות `chmod 600`), ו-Terraform כבר הורץ (`terraform apply`).

```bash
cd ansible
bash generate_inventory.sh       # מייצר inventory.ini מ-outputs של Terraform
ansible-playbook -i inventory.ini playbook.yml   # מגדיר שני שרתים
```

```
playbook.yml
   ├── k3s_servers
   │     ├── role: common   → עדכון + חבילות בסיסיות
   │     ├── role: docker   → התקנת Docker CE
   │     ├── role: k3s              → התקנת k3s + kubeconfig
   │     ├── role: ecr_credentials  → משיכת images פרטיים מ-ECR
   │     └── role: argocd           → ArgoCD + ה-Application (פריסת האפליקציה)
   └── jenkins_servers
         ├── role: common   → עדכון + חבילות בסיסיות
         ├── role: docker   → התקנת Docker CE
         └── role: jenkins  → Jenkins כ-Docker container (פורט 8080)
```

---

## מה כל Role עושה

### common
- מעדכן את apt cache
- מתקין: `curl`, `git`, `wget`, `unzip`

### docker
- מוסיף Docker GPG key ו-repository הרשמי
- מתקין: `docker-ce`, `docker-ce-cli`, `containerd.io`, `docker-compose-plugin`
- מוסיף את user `ubuntu` לgroup `docker`
- מפעיל ומגדיר Docker לעלות אוטומטית

### k3s
- מריץ את install script הרשמי של k3s
- מפעיל ומגדיר k3s לעלות אוטומטית
- מעתיק את ה-kubeconfig ל-`~/.kube/config`

### ecr_credentials
- מוריד את `ecr-credential-provider` (גרסה קבועה, מאומת מול ה-sha256 שלו) ומגדיר ל-k3s להשתמש בו
- כך ה-kubelet מושך images מ-ECR עם ה-IAM Role של השרת, בלי סיסמאות בשום מקום
- מפעיל מחדש את k3s רק אם אחד הקבצים השתנה

### argocd
- יוצר namespace `argocd` ומתקין ArgoCD (גרסה קבועה, `argocd_version` ב-`defaults`), ומחכה שיעלה
- מגדיר את ה-Application `eventhub` (נלקח מ-`argocd/application.yaml` בריפו ה-GitOps): סנכרון אוטומטי + self-heal
- מכאן ArgoCD פורס לבד את כל האפליקציה (backend, frontend, MongoDB, Ingress, CronJob הגיבוי), בלי `kubectl apply` ידני
- כל שלב בודק קודם אם הוא כבר קיים בקלאסטר, ולכן הרצה שנייה לא משנה כלום

### jenkins
- מוריד image של `jenkins/jenkins:lts` מ-DockerHub
- מריץ Jenkins כ-Docker container על פורט 8080
- שומר את הנתונים ב-`/opt/jenkins_home`

---

## generate_inventory.sh

קובץ `inventory.ini` נוצר אוטומטית מ-outputs של Terraform (`ec2_k3s_ip`, `ec2_jenkins_ip`):

```bash
bash generate_inventory.sh
# inventory.ini updated: k3s=51.21.199.165, jenkins=13.60.167.52
```

- הקובץ נכתב תמיד לתיקיית `ansible/`, בלי קשר לתיקייה ממנה מריצים את הסקריפט
- הוא **לא נשמר ב-git** (מופיע ב-`.gitignore`), כי הכתובות משתנות בכל `terraform apply`

---

## idempotent

הרצה שנייה של ה-playbook לא משנה כלום — כל task בודק אם מה שצריך כבר קיים לפני שהוא מריץ.

נבדק בפועל: הרצה שנייה על שני השרתים החזירה:

```
jenkins : ok=12  changed=0  unreachable=0  failed=0
k3s     : ok=13  changed=0  unreachable=0  failed=0
```

> אם המטמון של apt ישן משעה, המשימה `Update apt cache` תדווח `changed` פעם אחת (`cache_valid_time: 3600`). הרצה נוספת אחריה חוזרת ל-`changed=0`.

---

## בעיות נפוצות

**`$'\r': command not found` בהרצת `generate_inventory.sh`**
Git ל-Windows (`core.autocrlf=true`) הוסיף סיומות שורה של Windows לקבצים. הקובץ `.gitattributes` בשורש הריפו מחייב LF בקבצי `ansible/` וב-`*.sh`, ולכן בהורדה חדשה זה לא אמור לקרות. אם זה קרה בעותק ישן:

```bash
sed -i 's/\r$//' generate_inventory.sh
```

**`Unable to parse inventory.ini`**
הקובץ לא קיים (הוא לא ב-git). מריצים `bash generate_inventory.sh` ואז שוב את ה-playbook.

---

## קשר לשאר הפרויקט

```
Terraform → יוצר EC2 ומחזיר IPs
    │
    └── generate_inventory.sh → כותב IPs ל-inventory.ini
              │
              └── Ansible → מגדיר Docker + k3s + Jenkins על השרתים
                        └── k3s: גישה ל-ECR + ArgoCD ← פורס את האפליקציה מ-gitops-eventhub
```
