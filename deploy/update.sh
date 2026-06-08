#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
ENV_FILE="${ROOT_DIR}/deploy/deploy.env"

if [ ! -f "${ENV_FILE}" ]; then
  echo "Missing ${ENV_FILE}"
  exit 1
fi

# shellcheck disable=SC1090
source "${ENV_FILE}"

export PATH="$(dirname "${BUN_BIN}"):${PATH}"

cd "${APP_DIR}"

echo "Pulling latest changes..."
git pull --ff-only

echo "Installing dependencies..."
bun install

echo "Building..."
bun run build

echo "Restarting service..."
sudo systemctl restart prd-agent
sudo systemctl status prd-agent --no-pager

echo "Update complete."
