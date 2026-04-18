locals {
  lambda_names = ["authorizer", "auth-login", "micropub", "micropub-media", "posts-public", "seasons", "seasons-public"]
  lambda_envs_common = {
    POSTS_TABLE          = aws_dynamodb_table.posts.name
    TOKENS_TABLE         = aws_dynamodb_table.tokens.name
    SEASONS_TABLE        = aws_dynamodb_table.seasons.name
    CONTENT_BUCKET       = aws_s3_bucket.content.id
    MEDIA_BUCKET         = aws_s3_bucket.website.id
    MEDIA_PREFIX         = "media"
    MEDIA_URL_BASE       = "https://${local.domain}"
    SITE_URL             = "https://${local.domain}"
    JWT_SECRET_PARAM     = aws_ssm_parameter.jwt_secret.name
    ADMIN_PASSWORD_PARAM = aws_ssm_parameter.admin_password.name
    MEDIA_ENDPOINT       = "https://${local.api_domain}/micropub/media"
  }
}

data "archive_file" "lambda" {
  for_each    = toset(local.lambda_names)
  type        = "zip"
  source_file = "${path.module}/../lambdas/${each.key}/bootstrap"
  output_path = "${path.module}/.terraform/lambda-${each.key}.zip"
}

resource "aws_lambda_function" "fn" {
  for_each = toset(local.lambda_names)

  function_name    = "${local.project}-${each.key}"
  filename         = data.archive_file.lambda[each.key].output_path
  source_code_hash = data.archive_file.lambda[each.key].output_base64sha256
  role             = aws_iam_role.lambda_exec.arn
  handler          = "bootstrap"
  runtime          = "provided.al2023"
  timeout          = 10
  memory_size      = 256

  environment {
    variables = local.lambda_envs_common
  }

  tags = {
    project = local.project
  }
}

resource "aws_cloudwatch_log_group" "lambda" {
  for_each          = toset(local.lambda_names)
  name              = "/aws/lambda/${local.project}-${each.key}"
  retention_in_days = 14
}
