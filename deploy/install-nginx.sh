#!/usr/bin/env bash
set -euo pipefail

# Run as root/admin ONCE to wire nginx + SSL to the app on localhost:PORT.
# Requires sudo. Regular deploy user (feriyal) cannot run this.

if [ "$(id -u)" -ne 0 ] && ! sudo -n true 2>/dev/null; then
  echo "This script must be run by a user with sudo access."
  echo "Ask your server admin to run: sudo bash deploy/install-nginx.sh"
  exit 1
fi

ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
ENV_FILE="${ROOT_DIR}/deploy/deploy.env"

if [ ! -f "${ENV_FILE}" ]; then
  echo "Missing ${ENV_FILE}"
  echo "Create it first (copy from deploy/deploy.env.example)."
  exit 1
fi

# shellcheck disable=SC1090
source "${ENV_FILE}"

required_vars=(DOMAIN PORT)
for var in "${required_vars[@]}"; do
  if [ -z "${!var:-}" ]; then
    echo "Missing required variable: ${var}"
    exit 1
  fi
done

render_template() {
  local template="$1"
  local output="$2"
  sed \
    -e "s|__DOMAIN__|${DOMAIN}|g" \
    -e "s|__PORT__|${PORT}|g" \
    "${template}" > "${output}"
}

run_root() {
  if [ "$(id -u)" -eq 0 ]; then
    "$@"
  else
    sudo "$@"
  fi
}

if ! command -v nginx >/dev/null 2>&1; then
  echo "nginx is not installed."
  exit 1
fi

echo "Installing nginx site for ${DOMAIN} -> 127.0.0.1:${PORT}..."
render_template "${ROOT_DIR}/deploy/nginx.conf.template" "/tmp/${DOMAIN}.nginx"
run_root cp "/tmp/${DOMAIN}.nginx" "/etc/nginx/sites-available/${DOMAIN}"
rm "/tmp/${DOMAIN}.nginx"
run_root ln -sf "/etc/nginx/sites-available/${DOMAIN}" "/etc/nginx/sites-enabled/${DOMAIN}"

if [ ! -f "/etc/letsencrypt/live/${DOMAIN}/fullchain.pem" ]; then
  echo "Requesting SSL certificate..."
  run_root certbot --nginx -d "${DOMAIN}" || echo "Run manually: sudo certbot --nginx -d ${DOMAIN}"
fi

run_root nginx -t
run_root systemctl reload nginx

echo "nginx configured. Open https://${DOMAIN}"
