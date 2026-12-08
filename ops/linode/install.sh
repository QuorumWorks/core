#!/bin/bash
set -Eeuo pipefail
exec > >(tee -a /var/log/quorumworks-install.log) 2>&1

fail() { echo "ERROR: $*" >&2; exit 1; }
[[ -n "${APP_DOMAIN:-}" && "$APP_DOMAIN" =~ ^[A-Za-z0-9.-]+$ ]] || fail "A valid domain is required."
[[ -n "${ADMIN_EMAILS:-}" && -n "${EMAIL_FROM:-}" && -n "${SMTP_HOST:-}" ]] || fail "Administrator email, sender, and SMTP host are required."
[[ "${SMTP_PORT:-587}" =~ ^[0-9]{1,5}$ ]] || fail "SMTP port must be numeric."

VERSION="${VERSION:-latest}"
INSTALL_DIR=/opt/quorumworks
mkdir -p "$INSTALL_DIR/backups"
chmod 750 "$INSTALL_DIR" "$INSTALL_DIR/backups"
cd "$INSTALL_DIR"
BASE="https://raw.githubusercontent.com/QuorumWorks/core/v${VERSION}/ops/linode"
curl --fail --silent --show-error --location "https://raw.githubusercontent.com/QuorumWorks/core/v${VERSION}/docker-compose.example.yml" --output docker-compose.yml
curl --fail --silent --show-error --location "$BASE/upgrade.sh" --output /usr/local/bin/quorumworks-upgrade
curl --fail --silent --show-error --location "$BASE/rollback.sh" --output /usr/local/bin/quorumworks-rollback
chmod 750 /usr/local/bin/quorumworks-upgrade /usr/local/bin/quorumworks-rollback

export APP_DOMAIN ADMIN_EMAILS EMAIL_FROM SMTP_HOST SMTP_PORT SMTP_USER SMTP_PASSWORD VERSION
python3 - <<'PY'
import os
from pathlib import Path

def quote(value):
    return "'" + value.replace("\\", "\\\\").replace("'", "\\'").replace("\r", "").replace("\n", "") + "'"

values = {
    "COMPOSE_PROJECT_NAME": "quorumworks",
    "DOCKERHUB_NAMESPACE": "pilotkid",
    "QUORUMWORKS_VERSION": os.environ["VERSION"],
    "PUBLIC_URL": "https://" + os.environ["APP_DOMAIN"],
    "ADMIN_EMAILS": os.environ["ADMIN_EMAILS"],
    "EMAIL_PROVIDER": "smtp",
    "EMAIL_FROM": os.environ["EMAIL_FROM"],
    "SMTP_HOST": os.environ["SMTP_HOST"],
    "SMTP_PORT": os.environ.get("SMTP_PORT") or "587",
    "SMTP_USER": os.environ.get("SMTP_USER", ""),
    "SMTP_PASSWORD": os.environ.get("SMTP_PASSWORD", ""),
    "SITE_PORT": "8080",
    "LOG_LEVEL": "info",
}
envfile = Path("/opt/quorumworks/.env")
envfile.write_text("".join(f"{key}={quote(value)}\n" for key, value in values.items()))
envfile.chmod(0o600)
PY

cat > /etc/caddy/Caddyfile <<EOF
${APP_DOMAIN} {
  encode zstd gzip
  reverse_proxy 127.0.0.1:8080
}
EOF
caddy validate --config /etc/caddy/Caddyfile
systemctl enable --now caddy
systemctl reload caddy || systemctl restart caddy
docker compose pull
docker compose up -d
echo "QuorumWorks ${VERSION} installed. Open https://${APP_DOMAIN} after DNS and TLS are ready."
