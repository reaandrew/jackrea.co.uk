resource "aws_route53_zone" "jackrea_co_uk" {
  name    = "jackrea.co.uk"
  comment = "HostedZone created by Route53 Registrar"
}

resource "aws_route53_record" "blog" {
  zone_id = aws_route53_zone.jackrea_co_uk.zone_id
  name    = "blog.jackrea.co.uk"
  type    = "CNAME"
  ttl     = 300
  records = ["reaandrew.github.io"]
}
