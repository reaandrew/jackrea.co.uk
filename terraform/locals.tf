locals {
  account_id   = "276447169330"
  domain       = "blog.jackrea.co.uk"
  api_domain   = "api.jackrea.co.uk"
  admin_domain = "admin.jackrea.co.uk"
  project      = "jackrea-blog"
  site_root  = "${path.module}/.."
  site_files = toset([
    for f in setunion(
      fileset(local.site_root, "index.html"),
      fileset(local.site_root, "images/**"),
      fileset(local.site_root, "css/**"),
      fileset(local.site_root, "scripts/**"),
      ) : f
    if !endswith(f, "/.gitkeep") && f != ".gitkeep"
  ])

  content_types = {
    html = "text/html"
    css  = "text/css"
    js   = "application/javascript"
    json = "application/json"
    png  = "image/png"
    jpg  = "image/jpeg"
    jpeg = "image/jpeg"
    gif  = "image/gif"
    svg  = "image/svg+xml"
    ico  = "image/x-icon"
    txt  = "text/plain"
  }
}
