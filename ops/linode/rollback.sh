#!/bin/bash
set -Eeuo pipefail
if [[ $# -lt 1 || $# -gt 2 ]]; then echo "Usage: quorumworks-rollback VERSION [BACKUP_FILE]" >&2; exit 2; fi
INSTALL_DIR=/opt/quorumworks
cd "$INSTALL_DIR"
VERSION="${1#v}"
[[ "$VERSION" =~ ^[0-9]+\.[0-9]+\.[0-9]+([.-][A-Za-z0-9.-]+)?$ ]] || { echo "Invalid version: $VERSION" >&2; exit 1; }
docker compose stop api
if [[ -n "${2:-}" ]]; then
  [[ -f "$2" ]] || { echo "Backup file does not exist: $2" >&2; exit 1; }
  docker run --rm -v quorumworks_quorumworks-data:/data -v "$INSTALL_DIR/backups:/backups:ro" alpine:3.21 sh -ec 'find /data -mindepth 1 -maxdepth 1 -exec rm -rf -- {} +; tar -xzf "/backups/$(basename "$1")" -C /data' sh "$2"
fi
sed -i "s/^QUORUMWORKS_VERSION=.*/QUORUMWORKS_VERSION='${VERSION}'/" .env
curl --fail --silent --show-error --location "https://raw.githubusercontent.com/QuorumWorks/core/v${VERSION}/docker-compose.example.yml" --output docker-compose.yml
docker compose pull
docker compose up -d
echo "Application image rolled back to ${VERSION}."
if [[ -n "${2:-}" ]]; then echo "Database restored from $2."; else echo "Database was not restored; restore a pre-upgrade backup if schema changes require it."; fi