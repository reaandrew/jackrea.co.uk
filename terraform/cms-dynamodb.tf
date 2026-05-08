resource "aws_dynamodb_table" "posts" {
  name         = "${local.project}-posts"
  billing_mode = "PAY_PER_REQUEST"
  hash_key     = "post_id"

  attribute {
    name = "post_id"
    type = "S"
  }

  attribute {
    name = "status"
    type = "S"
  }

  attribute {
    name = "updated"
    type = "S"
  }

  global_secondary_index {
    name            = "status-updated-index"
    hash_key        = "status"
    range_key       = "updated"
    projection_type = "ALL"
  }

  point_in_time_recovery {
    enabled = true
  }

  tags = {
    project = local.project
  }
}

resource "aws_dynamodb_table" "seasons" {
  name         = "${local.project}-seasons"
  billing_mode = "PAY_PER_REQUEST"
  hash_key     = "season_id"

  attribute {
    name = "season_id"
    type = "S"
  }

  attribute {
    name = "status"
    type = "S"
  }

  global_secondary_index {
    name            = "status-index"
    hash_key        = "status"
    projection_type = "ALL"
  }

  point_in_time_recovery {
    enabled = true
  }

  tags = {
    project = local.project
  }
}

resource "aws_dynamodb_table" "tokens" {
  name         = "${local.project}-tokens"
  billing_mode = "PAY_PER_REQUEST"
  hash_key     = "token"

  attribute {
    name = "token"
    type = "S"
  }

  ttl {
    attribute_name = "expires_at"
    enabled        = true
  }

  tags = {
    project = local.project
  }
}
