#!/usr/bin/env bash
set -euo pipefail

# Installs and runs the app without sudo (user-level systemd).

ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
ENV_FILE="${ROOT_DIR}/deploy/deploy.env"
# shellcheck source=lib.sh
source "${ROOT_DIR}/deploy/lib.sh"
USER_UNIT_DIR="${HOME}/.config/systemd/user"
UNIT_NAME="prd-agent.service"

if [ ! -f "${ENV_FILE}" ]; then
  echo "Missing ${ENV_FILE}"
  echo "Copy deploy/deploy.env.example to deploy/deploy.env and edit it on the server."
  exit 1
fi

# shellcheck disable=SC1090
source "${ENV_FILE}"

required_vars=(APP_DIR DOMAIN PORT ORIGIN BUN_BIN)
for var in "${required_vars[@]}"; do
  if [ -z "${!var:-}" ]; then
    echo "Missing required variable: ${var} in deploy/deploy.env"
    exit 1
  fi
done

render_template() {
  local template="$1"
  local output="$2"
  local bun_bin_dir
  bun_bin_dir="$(dirname "${BUN_BIN}")"
  sed \
    -e "s|__APP_DIR__|${APP_DIR}|g" \
    -e "s|__DOMAIN__|${DOMAIN}|g" \
    -e "s|__PORT__|${PORT}|g" \
    -e "s|__ORIGIN__|${ORIGIN}|g" \
    -e "s|__BUN_BIN__|${BUN_BIN}|g" \
    -e "s|__BUN_BIN_DIR__|${bun_bin_dir}|g" \
    "${template}" > "${output}"
}

install_bun_if_needed() {
  if [ -x "${BUN_BIN}" ]; then
    echo "Bun found at ${BUN_BIN}"
    return 0
  fi

  echo "Installing Bun..."
  bash "${ROOT_DIR}/deploy/install-bun.sh"
}

install_bun_if_needed

export PATH="$(dirname "${BUN_BIN}"):${PATH}"

resolve_app_dir "${ROOT_DIR}"
cd "${APP_DIR}"

if [ ! -f .env ]; then
  cp .env.example .env
  echo "Created .env from .env.example — edit ${APP_DIR}/.env before going live."
fi

echo "Installing dependencies and building..."
bun install
bun run build

if [ ! -x "${BUN_BIN}" ]; then
  echo "Bun not found or not executable: ${BUN_BIN}" >&2
  exit 1
fi

if [ ! -f "${APP_DIR}/build/index.js" ]; then
  echo "Build output missing: ${APP_DIR}/build/index.js" >&2
  echo "Run: cd ${APP_DIR} && bun run build" >&2
  exit 1
fi

echo "Installing user systemd service (no sudo)..."
mkdir -p "${USER_UNIT_DIR}"
render_template "${ROOT_DIR}/deploy/prd-agent.service.template" "${USER_UNIT_DIR}/${UNIT_NAME}"

systemctl --user daemon-reload
systemctl --user enable "${UNIT_NAME}"
systemctl --user restart "${UNIT_NAME}"
systemctl --user status "${UNIT_NAME}" --no-pager

if loginctl enable-linger "${USER}" 2>/dev/null; then
  echo "Enabled linger so the app keeps running after logout."
else
  echo "Note: loginctl enable-linger may require admin. App stops when you log out unless linger is enabled."
fi

echo "Checking app on 127.0.0.1:${PORT}..."
sleep 1
curl -sf -o /dev/null -w "HTTP %{http_code}\n" "http://127.0.0.1:${PORT}" || true

echo ""
echo "App install complete (no sudo used)."
echo "If HTTPS is not working yet, ask your server admin to run:"
echo "  sudo bash ${ROOT_DIR}/deploy/install-nginx.sh"
echo ""
echo "Or give them the generated config:"
echo "  sed ... deploy/nginx.conf.template  # see deploy/install-nginx.sh"
