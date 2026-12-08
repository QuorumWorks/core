#!/bin/bash
# <UDF name="APP_DOMAIN" label="Domain name" example="elections.example.com (point DNS to this Linode)" />
# <UDF name="ADMIN_EMAILS" label="Election administrator email addresses" example="admin@example.com,board@example.com" />
# <UDF name="EMAIL_FROM" label="Email sender" example="elections@example.com" />
# <UDF name="SMTP_HOST" label="SMTP host" />
# <UDF name="SMTP_PORT" label="SMTP port" default="587" />
# <UDF name="SMTP_USER" label="SMTP username" />
# <UDF name="SMTP_PASSWORD" label="SMTP password" />
# <UDF name="APP_VERSION" label="QuorumWorks release version" default="latest" example="latest or 0.1.1" />

set -Eeuo pipefail
exec > >(tee -a /var/log/quorumworks-install.log) 2>&1

[[ -n "${APP_DOMAIN:-}" && "$APP_DOMAIN" =~ ^[A-Za-z0-9.-]+$ ]] || { echo "Set a valid domain name." >&2; exit 1; }
[[ -n "${ADMIN_EMAILS:-}" && -n "${EMAIL_FROM:-}" && -n "${SMTP_HOST:-}" ]] || { echo "Administrator email, sender, and SMTP host are required." >&2; exit 1; }

VERSION="${APP_VERSION:-latest}"
if [[ "$VERSION" == "latest" ]]; then
  VERSION="$(curl --fail --silent --show-error https://api.github.com/repos/QuorumWorks/core/releases/latest | python3 -c 'import json,sys; print(json.load(sys.stdin)["tag_name"])')"
fi
VERSION="${VERSION#v}"
[[ "$VERSION" =~ ^[0-9]+\.[0-9]+\.[0-9]+([.-][A-Za-z0-9.-]+)?$ ]] || { echo "Invalid release version: $VERSION" >&2; exit 1; }

export DEBIAN_FRONTEND=noninteractive
apt-get update
apt-get install -y ca-certificates curl docker.io docker-compose-v2 caddy python3
systemctl enable --now docker

mkdir -p /opt/quorumworks
chmod 750 /opt/quorumworks
curl --fail --silent --show-error --location \
  "https://raw.githubusercontent.com/QuorumWorks/core/v${VERSION}/ops/linode/install.sh" \
  --output /opt/quorumworks/install.sh
chmod 750 /opt/quorumworks/install.sh
export APP_DOMAIN ADMIN_EMAILS EMAIL_FROM SMTP_HOST SMTP_PORT SMTP_USER SMTP_PASSWORD VERSION
/opt/quorumworks/install.sh
