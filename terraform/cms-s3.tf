resource "aws_s3_bucket" "content" {
  bucket = "${local.project}-content-${local.account_id}"
}

resource "aws_s3_bucket_versioning" "content" {
  bucket = aws_s3_bucket.content.id
  versioning_configuration {
    status = "Enabled"
  }
}

resource "aws_s3_bucket_server_side_encryption_configuration" "content" {
  bucket = aws_s3_bucket.content.id
  rule {
    apply_server_side_encryption_by_default {
      sse_algorithm = "AES256"
    }
  }
}

resource "aws_s3_bucket_public_access_block" "content" {
  bucket                  = aws_s3_bucket.content.id
  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}

# Media uploads (images embedded in posts) live under media/ in the existing
# blog website bucket so they're served directly via CloudFront with a long
# cache header.
resource "aws_s3_bucket_cors_configuration" "media_uploads" {
  bucket = aws_s3_bucket.website.id

  cors_rule {
    allowed_headers = ["*"]
    allowed_methods = ["GET", "HEAD"]
    allowed_origins = ["https://${local.domain}", "https://${local.admin_domain}"]
    max_age_seconds = 3000
  }
}
