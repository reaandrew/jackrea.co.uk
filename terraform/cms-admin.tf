resource "aws_s3_bucket" "admin" {
  bucket = local.admin_domain
}

resource "aws_s3_bucket_ownership_controls" "admin" {
  bucket = aws_s3_bucket.admin.id
  rule {
    object_ownership = "BucketOwnerEnforced"
  }
}

resource "aws_s3_bucket_public_access_block" "admin" {
  bucket                  = aws_s3_bucket.admin.id
  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}

resource "aws_cloudfront_origin_access_control" "admin" {
  name                              = "${local.admin_domain}-oac"
  description                       = "OAC for ${local.admin_domain}"
  origin_access_control_origin_type = "s3"
  signing_behavior                  = "always"
  signing_protocol                  = "sigv4"
}

resource "aws_cloudfront_distribution" "admin" {
  enabled             = true
  is_ipv6_enabled     = true
  comment             = "Jack's Blog Admin"
  default_root_object = "index.html"
  price_class         = "PriceClass_100"
  http_version        = "http2"
  aliases             = [local.admin_domain]

  origin {
    origin_id                = "S3-${local.admin_domain}"
    domain_name              = aws_s3_bucket.admin.bucket_regional_domain_name
    origin_access_control_id = aws_cloudfront_origin_access_control.admin.id
  }

  default_cache_behavior {
    target_origin_id       = "S3-${local.admin_domain}"
    viewer_protocol_policy = "redirect-to-https"
    allowed_methods        = ["GET", "HEAD", "OPTIONS"]
    cached_methods         = ["GET", "HEAD"]
    compress               = true
    min_ttl                = 0
    default_ttl            = 60
    max_ttl                = 300

    forwarded_values {
      query_string = false
      cookies {
        forward = "none"
      }
    }
  }

  custom_error_response {
    error_code            = 403
    response_code         = 200
    response_page_path    = "/index.html"
    error_caching_min_ttl = 0
  }

  custom_error_response {
    error_code            = 404
    response_code         = 200
    response_page_path    = "/index.html"
    error_caching_min_ttl = 0
  }

  restrictions {
    geo_restriction {
      restriction_type = "none"
    }
  }

  viewer_certificate {
    acm_certificate_arn      = aws_acm_certificate.admin.arn
    ssl_support_method       = "sni-only"
    minimum_protocol_version = "TLSv1.2_2021"
  }

  depends_on = [aws_acm_certificate_validation.admin]
}

data "aws_iam_policy_document" "admin_oac" {
  statement {
    sid     = "AllowCloudFrontServicePrincipal"
    effect  = "Allow"
    actions = ["s3:GetObject"]

    principals {
      type        = "Service"
      identifiers = ["cloudfront.amazonaws.com"]
    }

    resources = ["${aws_s3_bucket.admin.arn}/*"]

    condition {
      test     = "StringEquals"
      variable = "AWS:SourceArn"
      values   = [aws_cloudfront_distribution.admin.arn]
    }
  }
}

resource "aws_s3_bucket_policy" "admin" {
  bucket     = aws_s3_bucket.admin.id
  policy     = data.aws_iam_policy_document.admin_oac.json
  depends_on = [aws_s3_bucket_public_access_block.admin]
}

resource "aws_route53_record" "admin" {
  zone_id = aws_route53_zone.jackrea_co_uk.zone_id
  name    = local.admin_domain
  type    = "A"

  alias {
    name                   = aws_cloudfront_distribution.admin.domain_name
    zone_id                = aws_cloudfront_distribution.admin.hosted_zone_id
    evaluate_target_health = false
  }
}

# Admin UI files (uploaded after `npm run build`)
locals {
  admin_dist_dir = "${path.module}/../admin/dist"
  admin_files    = fileset(local.admin_dist_dir, "**")
  admin_content_types = {
    html  = "text/html"
    css   = "text/css"
    js    = "application/javascript"
    json  = "application/json"
    svg   = "image/svg+xml"
    png   = "image/png"
    ico   = "image/x-icon"
    woff  = "font/woff"
    woff2 = "font/woff2"
    map   = "application/json"
    txt   = "text/plain"
  }
}

resource "aws_s3_object" "admin" {
  for_each = local.admin_files

  bucket       = aws_s3_bucket.admin.id
  key          = each.value
  source       = "${local.admin_dist_dir}/${each.value}"
  etag         = filemd5("${local.admin_dist_dir}/${each.value}")
  content_type = lookup(local.admin_content_types, lower(regex("[^.]+$", each.value)), "application/octet-stream")
  cache_control = endswith(each.value, "index.html") ? "no-cache, no-store, must-revalidate" : "public, max-age=31536000, immutable"
}

output "admin_url" {
  value = "https://${local.admin_domain}"
}
