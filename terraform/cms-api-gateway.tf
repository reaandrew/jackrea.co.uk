resource "aws_apigatewayv2_api" "cms" {
  name          = "${local.project}-api"
  protocol_type = "HTTP"

  cors_configuration {
    allow_origins  = ["https://${local.domain}", "https://${local.admin_domain}", "http://localhost:5173"]
    allow_methods  = ["GET", "POST", "PUT", "DELETE", "OPTIONS"]
    allow_headers  = ["Content-Type", "Authorization"]
    expose_headers = ["Location"]
    max_age        = 300
  }
}

resource "aws_cloudwatch_log_group" "apigw" {
  name              = "/aws/apigateway/${local.project}"
  retention_in_days = 14
}

resource "aws_apigatewayv2_stage" "default" {
  api_id      = aws_apigatewayv2_api.cms.id
  name        = "$default"
  auto_deploy = true

  default_route_settings {
    throttling_burst_limit = 50
    throttling_rate_limit  = 25
  }

  access_log_settings {
    destination_arn = aws_cloudwatch_log_group.apigw.arn
    format = jsonencode({
      requestId      = "$context.requestId"
      ip             = "$context.identity.sourceIp"
      requestTime    = "$context.requestTime"
      httpMethod     = "$context.httpMethod"
      routeKey       = "$context.routeKey"
      status         = "$context.status"
      responseLength = "$context.responseLength"
      integrationErr = "$context.integrationErrorMessage"
    })
  }
}

resource "aws_apigatewayv2_domain_name" "api" {
  domain_name = local.api_domain

  domain_name_configuration {
    certificate_arn = aws_acm_certificate_validation.api.certificate_arn
    endpoint_type   = "REGIONAL"
    security_policy = "TLS_1_2"
  }
}

resource "aws_apigatewayv2_api_mapping" "api" {
  api_id      = aws_apigatewayv2_api.cms.id
  domain_name = aws_apigatewayv2_domain_name.api.id
  stage       = aws_apigatewayv2_stage.default.id
}

resource "aws_route53_record" "api" {
  zone_id = aws_route53_zone.jackrea_co_uk.zone_id
  name    = local.api_domain
  type    = "A"

  alias {
    name                   = aws_apigatewayv2_domain_name.api.domain_name_configuration[0].target_domain_name
    zone_id                = aws_apigatewayv2_domain_name.api.domain_name_configuration[0].hosted_zone_id
    evaluate_target_health = false
  }
}

# Authorizer
resource "aws_apigatewayv2_authorizer" "jwt" {
  api_id                            = aws_apigatewayv2_api.cms.id
  authorizer_type                   = "REQUEST"
  authorizer_uri                    = aws_lambda_function.fn["authorizer"].invoke_arn
  authorizer_payload_format_version = "2.0"
  name                              = "jwt-authorizer"
  enable_simple_responses           = true
  identity_sources                  = ["$request.header.Authorization"]
  authorizer_result_ttl_in_seconds  = 0
}

# Integrations
resource "aws_apigatewayv2_integration" "fn" {
  for_each = toset(local.lambda_names)

  api_id                 = aws_apigatewayv2_api.cms.id
  integration_type       = "AWS_PROXY"
  integration_uri        = aws_lambda_function.fn[each.key].invoke_arn
  integration_method     = "POST"
  payload_format_version = "2.0"
}

resource "aws_lambda_permission" "apigw" {
  for_each = toset(local.lambda_names)

  statement_id  = "AllowAPIGWInvoke"
  action        = "lambda:InvokeFunction"
  function_name = aws_lambda_function.fn[each.key].function_name
  principal     = "apigateway.amazonaws.com"
  source_arn    = "${aws_apigatewayv2_api.cms.execution_arn}/*/*"
}

# Routes
# Public routes
resource "aws_apigatewayv2_route" "auth_login" {
  api_id    = aws_apigatewayv2_api.cms.id
  route_key = "POST /auth/login"
  target    = "integrations/${aws_apigatewayv2_integration.fn["auth-login"].id}"
}

resource "aws_apigatewayv2_route" "posts_list" {
  api_id    = aws_apigatewayv2_api.cms.id
  route_key = "GET /posts"
  target    = "integrations/${aws_apigatewayv2_integration.fn["posts-public"].id}"
}

resource "aws_apigatewayv2_route" "posts_get" {
  api_id    = aws_apigatewayv2_api.cms.id
  route_key = "GET /posts/{id}"
  target    = "integrations/${aws_apigatewayv2_integration.fn["posts-public"].id}"
}

# Authenticated Micropub routes
resource "aws_apigatewayv2_route" "micropub_get" {
  api_id             = aws_apigatewayv2_api.cms.id
  route_key          = "GET /micropub"
  target             = "integrations/${aws_apigatewayv2_integration.fn["micropub"].id}"
  authorizer_id      = aws_apigatewayv2_authorizer.jwt.id
  authorization_type = "CUSTOM"
}

resource "aws_apigatewayv2_route" "micropub_post" {
  api_id             = aws_apigatewayv2_api.cms.id
  route_key          = "POST /micropub"
  target             = "integrations/${aws_apigatewayv2_integration.fn["micropub"].id}"
  authorizer_id      = aws_apigatewayv2_authorizer.jwt.id
  authorization_type = "CUSTOM"
}

resource "aws_apigatewayv2_route" "micropub_media" {
  api_id             = aws_apigatewayv2_api.cms.id
  route_key          = "POST /micropub/media"
  target             = "integrations/${aws_apigatewayv2_integration.fn["micropub-media"].id}"
  authorizer_id      = aws_apigatewayv2_authorizer.jwt.id
  authorization_type = "CUSTOM"
}

# Public season routes
resource "aws_apigatewayv2_route" "seasons_list_public" {
  api_id    = aws_apigatewayv2_api.cms.id
  route_key = "GET /seasons"
  target    = "integrations/${aws_apigatewayv2_integration.fn["seasons-public"].id}"
}

resource "aws_apigatewayv2_route" "seasons_get_public" {
  api_id    = aws_apigatewayv2_api.cms.id
  route_key = "GET /seasons/{id}"
  target    = "integrations/${aws_apigatewayv2_integration.fn["seasons-public"].id}"
}

resource "aws_apigatewayv2_route" "seasons_active_public" {
  api_id    = aws_apigatewayv2_api.cms.id
  route_key = "GET /seasons/scope/{scope}"
  target    = "integrations/${aws_apigatewayv2_integration.fn["seasons-public"].id}"
}

# Authenticated season admin routes
resource "aws_apigatewayv2_route" "seasons_admin_list" {
  api_id             = aws_apigatewayv2_api.cms.id
  route_key          = "GET /admin/seasons"
  target             = "integrations/${aws_apigatewayv2_integration.fn["seasons"].id}"
  authorizer_id      = aws_apigatewayv2_authorizer.jwt.id
  authorization_type = "CUSTOM"
}

resource "aws_apigatewayv2_route" "seasons_admin_get" {
  api_id             = aws_apigatewayv2_api.cms.id
  route_key          = "GET /admin/seasons/{id}"
  target             = "integrations/${aws_apigatewayv2_integration.fn["seasons"].id}"
  authorizer_id      = aws_apigatewayv2_authorizer.jwt.id
  authorization_type = "CUSTOM"
}

resource "aws_apigatewayv2_route" "seasons_admin_create" {
  api_id             = aws_apigatewayv2_api.cms.id
  route_key          = "POST /admin/seasons"
  target             = "integrations/${aws_apigatewayv2_integration.fn["seasons"].id}"
  authorizer_id      = aws_apigatewayv2_authorizer.jwt.id
  authorization_type = "CUSTOM"
}

resource "aws_apigatewayv2_route" "seasons_admin_update" {
  api_id             = aws_apigatewayv2_api.cms.id
  route_key          = "PUT /admin/seasons/{id}"
  target             = "integrations/${aws_apigatewayv2_integration.fn["seasons"].id}"
  authorizer_id      = aws_apigatewayv2_authorizer.jwt.id
  authorization_type = "CUSTOM"
}

resource "aws_apigatewayv2_route" "seasons_admin_delete" {
  api_id             = aws_apigatewayv2_api.cms.id
  route_key          = "DELETE /admin/seasons/{id}"
  target             = "integrations/${aws_apigatewayv2_integration.fn["seasons"].id}"
  authorizer_id      = aws_apigatewayv2_authorizer.jwt.id
  authorization_type = "CUSTOM"
}

output "api_endpoint" {
  value = "https://${local.api_domain}"
}
