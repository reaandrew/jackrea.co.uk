resource "random_password" "jwt_secret" {
  length  = 64
  special = false
}

resource "aws_ssm_parameter" "jwt_secret" {
  name  = "/${local.project}/jwt-secret"
  type  = "SecureString"
  value = random_password.jwt_secret.result

  lifecycle {
    ignore_changes = [value]
  }
}

# Admin password is created with a random initial value. Rotate it manually
# via `aws ssm put-parameter --name /jackrea-blog/admin-password --type SecureString --value '...' --overwrite`.
resource "random_password" "admin_password" {
  length  = 24
  special = true
}

resource "aws_ssm_parameter" "admin_password" {
  name  = "/${local.project}/admin-password"
  type  = "SecureString"
  value = random_password.admin_password.result

  lifecycle {
    ignore_changes = [value]
  }
}

output "admin_password_initial" {
  value       = random_password.admin_password.result
  description = "Initial admin password (rotate immediately via ssm put-parameter)"
  sensitive   = true
}
