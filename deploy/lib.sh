#!/usr/bin/env bash

resolve_app_dir() {
  local root_dir="$1"

  if [ -d "${APP_DIR}" ] && [ -f "${APP_DIR}/package.json" ]; then
    return 0
  fi

  if [ -f "${root_dir}/package.json" ]; then
    echo "Warning: APP_DIR=${APP_DIR} not found. Using repo directory ${root_dir} instead."
    echo "Update deploy/deploy.env: APP_DIR=${root_dir}"
    APP_DIR="${root_dir}"
    return 0
  fi

  echo "APP_DIR does not exist: ${APP_DIR}" >&2
  echo "Fix deploy/deploy.env, for example:" >&2
  echo "  APP_DIR=${root_dir}" >&2
  exit 1
}
