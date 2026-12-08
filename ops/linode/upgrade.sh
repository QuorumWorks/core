#!/bin/bash
set -Eeuo pipefail
INSTALL_DIR=/opt/quorumworks
cd "$INSTALL_DIR"
VERSION="${1:-latest}"
if [[ "$VERSION" == "latest" ]]; then
  VERSION="$(curl --fail --silent --show-error https://api.github.com/repos/QuorumWorks/core/releases/latest | python3 -c 'import json,sys; print(json.load(sys.stdin)["tag_name"])')"
fi
VERSION="${VERSION#v}"
[[ "$VERSION" =~ ^[0-9]+\.[0-9]+\.[0-9]+([.-][A-Za-z0-9.-]+)?$ ]] || { echo "Invalid release version: $VERSION" >&2; exit 1; }
STAMP="$(date -u +%Y%m%dT%H%M%SZ)"
BACKUP="$INSTALL_DIR/backups/quorumworks-${STAMP}.tar.gz"
docker compose stop api
docker run --rm -v quorumworks_quorumworks-data:/data:ro -v "$INSTALL_DIR/backups:/backups" alpine:3.21 tar -czf "/backups/$(basename "$BACKUP")" -C /data .
sed -i "s/^QUORUMWORKS_VERSION=.*/QUORUMWORKS_VERSION='${VERSION}'/" .env
curl --fail --silent --show-error --location "https://raw.githubusercontent.com/QuorumWorks/core/v${VERSION}/docker-compose.example.yml" --output docker-compose.yml
docker compose pull
docker compose up -d
echo "Upgraded to ${VERSION}; pre-upgrade database backup: ${BACKUP}"