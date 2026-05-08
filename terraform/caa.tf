resource "aws_route53_record" "caa" {
  zone_id = aws_route53_zone.jackrea_co_uk.zone_id
  name    = "jackrea.co.uk"
  type    = "CAA"
  ttl     = 300

  records = [
    "0 issue \"amazon.com\"",
    "0 issue \"amazontrust.com\"",
    "0 issue \"awstrust.com\"",
    "0 issue \"amazonaws.com\"",
    "0 issuewild \"amazon.com\"",
    "0 issuewild \"amazontrust.com\"",
  ]
}
