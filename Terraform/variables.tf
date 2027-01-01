variable "aws_region" {
  description = "AWS region"
  type        = string
  default     = "eu-north-1"
}

variable "project_name" {
  description = "Project name prefix"
  type        = string
  default     = "eventhub"
}

variable "ami_id" {
  description = "AMI ID for EC2 (Ubuntu 22.04)"
  type        = string
  default     = "ami-0701e90ecd36eb569"
}

variable "instance_type" {
  description = "EC2 instance type"
  type        = string
  default     = "t3.medium"
}

variable "key_name" {
  description = "Name of the EC2 Key Pair that Terraform manages"
  type        = string
  default     = "eventhub-key"
}

variable "public_key_path" {
  description = "Path to the SSH public key file used to create the Key Pair (the private key stays on your machine)"
  type        = string
  default     = "eventhub-key.pub"
}

variable "vpc_cidr" {
  description = "CIDR block of the VPC"
  type        = string
  default     = "10.0.0.0/16"
}

variable "subnet_cidr" {
  description = "CIDR block of the public subnet"
  type        = string
  default     = "10.0.1.0/24"
}

variable "allowed_cidr_blocks" {
  description = "CIDR blocks allowed to reach the servers (SSH, HTTP, Jenkins, NodePort)"
  type        = list(string)
  default     = ["0.0.0.0/0"]
}

variable "backup_bucket_name" {
  description = "Name of the S3 bucket for MongoDB backups (must be globally unique)"
  type        = string
  default     = "eventhub-backups-idannadler"
}

variable "k3s_volume_size" {
  description = "Root disk size (GB) of the k3s server"
  type        = number
  default     = 20
}
