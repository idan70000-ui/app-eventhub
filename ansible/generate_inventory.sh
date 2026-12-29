#!/bin/bash
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
TERRAFORM="/mnt/c/Users/idan7/AppData/Local/Microsoft/WinGet/Links/terraform.exe"
TERRAFORM_DIR="/mnt/c/Users/idan7/OneDrive/Desktop/Final-project-DevOps/app-eventhub/Terraform"

cd "$TERRAFORM_DIR"

K3S_IP=$("$TERRAFORM" output -raw ec2_k3s_ip 2>/dev/null | tr -d '\r')
JENKINS_IP=$("$TERRAFORM" output -raw ec2_jenkins_ip 2>/dev/null | tr -d '\r')

if [ -z "$K3S_IP" ] || [ -z "$JENKINS_IP" ]; then
  echo "Error: could not read Terraform outputs. Run 'terraform apply' first."
  exit 1
fi

cat > "$SCRIPT_DIR/inventory.ini" <<EOF
[k3s_servers]
k3s ansible_host=${K3S_IP} ansible_user=ubuntu ansible_ssh_private_key_file=~/.ssh/eventhub-key.pem

[jenkins_servers]
jenkins ansible_host=${JENKINS_IP} ansible_user=ubuntu ansible_ssh_private_key_file=~/.ssh/eventhub-key.pem
EOF

echo "inventory.ini updated: k3s=${K3S_IP}, jenkins=${JENKINS_IP}"
