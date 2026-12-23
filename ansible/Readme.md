# שלב 2 (Ansible) — ניהול שרתים

## מה עשינו

כתבנו Ansible playbook עם 4 roles שמגדיר שני שרתי EC2 (שנוצרו ב-Terraform) מאפס — k3s server ו-Jenkins server.

---

## איך זה עובד

```
bash generate_inventory.sh       # מייצר inventory.ini מ-outputs של Terraform
ansible-playbook -i inventory.ini playbook.yml   # מגדיר שני שרתים
```

```
playbook.yml
   ├── k3s_servers
   │     ├── role: common   → עדכון + חבילות בסיסיות
   │     ├── role: docker   → התקנת Docker CE
   │     └── role: k3s      → התקנת k3s + kubeconfig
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

### jenkins
- מוריד image של `jenkins/jenkins:lts` מ-DockerHub
- מריץ Jenkins כ-Docker container על פורט 8080
- שומר את הנתונים ב-`/opt/jenkins_home`

---

## generate_inventory.sh

קובץ `inventory.ini` נוצר אוטומטית מ-outputs של Terraform:

```bash
bash generate_inventory.sh
# inventory.ini updated: k3s=51.21.199.165, jenkins=13.60.167.52
```

---

## idempotent

הרצה שנייה של ה-playbook לא משנה כלום — כל task בודק אם מה שצריך כבר קיים לפני שהוא מריץ.

---

## קשר לשאר הפרויקט

```
Terraform → יוצר EC2 ומחזיר IPs
    │
    └── generate_inventory.sh → כותב IPs ל-inventory.ini
              │
              └── Ansible → מגדיר Docker + k3s + Jenkins על השרתים
```
