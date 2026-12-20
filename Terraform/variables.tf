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
  description = "EC2 Key Pair name"
  type        = string
}
