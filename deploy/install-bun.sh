#!/usr/bin/env bash
set -euo pipefail

# Install Bun to ~/.bun/bin without sudo.
# Works when `unzip` is missing by falling back to python3.

BUN_INSTALL_DIR="${BUN_INSTALL_DIR:-${HOME}/.bun}"
BUN_BIN="${BUN_BIN:-${BUN_INSTALL_DIR}/bin/bun}"

if [ -x "${BUN_BIN}" ]; then
  echo "Bun already installed at ${BUN_BIN}"
  "${BUN_BIN}" --version
  exit 0
fi

detect_arch() {
  case "$(uname -s)-$(uname -m)" in
    Linux-x86_64) echo "linux-x64" ;;
    Linux-aarch64 | Linux-arm64) echo "linux-aarch64" ;;
    Darwin-arm64) echo "darwin-aarch64" ;;
    Darwin-x86_64) echo "darwin-x64" ;;
    *)
      echo "Unsupported platform: $(uname -s) $(uname -m)" >&2
      exit 1
      ;;
  esac
}

extract_zip() {
  local zip_file="$1"
  local dest="$2"

  if command -v unzip >/dev/null 2>&1; then
    unzip -qo "${zip_file}" -d "${dest}"
    return 0
  fi

  if command -v python3 >/dev/null 2>&1; then
    python3 - "${zip_file}" "${dest}" <<'PY'
import sys, zipfile
zipfile.ZipFile(sys.argv[1]).extractall(sys.argv[2])
PY
    return 0
  fi

  echo "Need unzip or python3 to install Bun." >&2
  echo "Ask admin: sudo apt install unzip" >&2
  exit 1
}

install_bun_manual() {
  local arch="$1"
  local tmp
  tmp="$(mktemp -d)"
  trap 'rm -rf "${tmp}"' EXIT

  echo "Downloading Bun (${arch})..."
  curl -fsSL "https://github.com/oven-sh/bun/releases/latest/download/bun-${arch}.zip" \
    -o "${tmp}/bun.zip"

  extract_zip "${tmp}/bun.zip" "${tmp}/extract"

  mkdir -p "${BUN_INSTALL_DIR}/bin"
  install -m 755 "${tmp}/extract/bun-${arch}/bun" "${BUN_BIN}"
  echo "Installed Bun to ${BUN_BIN}"
  "${BUN_BIN}" --version
}

ARCH="$(detect_arch)"

if command -v unzip >/dev/null 2>&1; then
  echo "Installing Bun via bun.sh installer..."
  curl -fsSL https://bun.sh/install | bash
else
  echo "unzip not found — installing Bun manually with python3/curl..."
  install_bun_manual "${ARCH}"
fi

echo ""
echo "Add to your shell profile if needed:"
echo "  export PATH=\"${BUN_INSTALL_DIR}/bin:\$PATH\""
