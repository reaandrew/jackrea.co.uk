#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")"

LAMBDAS=(authorizer auth-login micropub micropub-media posts-public seasons seasons-public)

echo "==> go mod tidy"
go mod tidy

for name in "${LAMBDAS[@]}"; do
  echo "==> building $name"
  GOOS=linux GOARCH=amd64 CGO_ENABLED=0 go build -trimpath -ldflags="-s -w" -o "$name/bootstrap" "./$name"
done

echo "==> done"
