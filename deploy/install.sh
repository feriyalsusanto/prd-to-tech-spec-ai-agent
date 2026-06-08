#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
ENV_FILE="${ROOT_DIR}/deploy/deploy.env"

if [ ! -f "${ENV_FILE}" ]; then
  echo "Missing ${ENV_FILE}"
  echo "Copy deploy/deploy.env.example to deploy/deploy.env and edit it on the server."
  exit 1
fi

# shellcheck disable=SC1090
source "${ENV_FILE}"

required_vars=(APP_DIR APP_USER DOMAIN PORT ORIGIN BUN_BIN)
for var in "${required_vars[@]}"; do
  if [ -z "${!var:-}" ]; then
    echo "Missing required variable: ${var} in deploy/deploy.env"
    exit 1
  fi
done

render_template() {
  local template="$1"
  local output="$2"
  sed \
    -e "s|__APP_DIR__|${APP_DIR}|g" \
    -e "s|__APP_USER__|${APP_USER}|g" \
    -e "s|__DOMAIN__|${DOMAIN}|g" \
    -e "s|__PORT__|${PORT}|g" \
    -e "s|__ORIGIN__|${ORIGIN}|g" \
    -e "s|__BUN_BIN__|${BUN_BIN}|g" \
    "${template}" > "${output}"
}

echo "Installing Bun if needed..."
if [ ! -x "${BUN_BIN}" ]; then
  curl -fsSL https://bun.sh/install | bash
fi

export PATH="$(dirname "${BUN_BIN}"):${PATH}"

cd "${APP_DIR}"

if [ ! -f .env ]; then
  cp .env.example .env
  echo "Created .env from .env.example — edit ${APP_DIR}/.env before going live."
fi

echo "Installing dependencies and building..."
bun install
bun run build

echo "Installing systemd service..."
render_template "${ROOT_DIR}/deploy/prd-agent.service.template" /tmp/prd-agent.service
sudo cp /tmp/prd-agent.service /etc/systemd/system/prd-agent.service
rm /tmp/prd-agent.service
sudo systemctl daemon-reload
sudo systemctl enable prd-agent
sudo systemctl restart prd-agent
sudo systemctl status prd-agent --no-pager

echo "Checking app on 127.0.0.1:${PORT}..."
curl -sf -o /dev/null -w "HTTP %{http_code}\n" "http://127.0.0.1:${PORT}" || true

if command -v nginx >/dev/null 2>&1; then
  echo "Installing nginx site..."
  render_template "${ROOT_DIR}/deploy/nginx.conf.template" "/tmp/${DOMAIN}.nginx"
  sudo cp "/tmp/${DOMAIN}.nginx" "/etc/nginx/sites-available/${DOMAIN}"
  rm "/tmp/${DOMAIN}.nginx"
  sudo ln -sf "/etc/nginx/sites-available/${DOMAIN}" "/etc/nginx/sites-enabled/${DOMAIN}"

  if [ ! -f "/etc/letsencrypt/live/${DOMAIN}/fullchain.pem" ]; then
    echo "Requesting SSL certificate..."
    sudo certbot --nginx -d "${DOMAIN}" || echo "Run manually: sudo certbot --nginx -d ${DOMAIN}"
  fi

  sudo nginx -t
  sudo systemctl reload nginx
else
  echo "nginx not found. Point your reverse proxy to http://127.0.0.1:${PORT}"
fi

echo "Install complete."
