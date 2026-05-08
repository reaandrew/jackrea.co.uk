resource "aws_route53_zone" "jackrea_co_uk" {
  name    = "jackrea.co.uk"
  comment = "HostedZone created by Route53 Registrar"
}

resource "aws_route53_record" "blog" {
  zone_id = aws_route53_zone.jackrea_co_uk.zone_id
  name    = local.domain
  type    = "A"

  alias {
    name                   = aws_cloudfront_distribution.website.domain_name
    zone_id                = aws_cloudfront_distribution.website.hosted_zone_id
    evaluate_target_health = false
  }
}
