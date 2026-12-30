output "ec2_k3s_ip" {
  description = "Public IP of the k3s server"
  value       = aws_instance.app.public_ip
}

output "ec2_jenkins_ip" {
  description = "Public IP of the Jenkins server"
  value       = aws_instance.jenkins.public_ip
}

output "ecr_backend_url" {
  description = "ECR URL for backend image"
  value       = aws_ecr_repository.backend.repository_url
}

output "ecr_frontend_url" {
  description = "ECR URL for frontend image"
  value       = aws_ecr_repository.frontend.repository_url
}

output "s3_bucket_name" {
  description = "S3 bucket for backups"
  value       = aws_s3_bucket.backups.bucket
}

output "ecr_backup_url" {
  description = "ECR URL for backup image"
  value       = aws_ecr_repository.backup.repository_url
}
