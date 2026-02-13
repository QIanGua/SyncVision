#!/usr/bin/env bash
set -euo pipefail

if command -v sccache >/dev/null 2>&1; then
  : "${SCCACHE_DIR:=/tmp/sccache-syncvision}"
  mkdir -p "${SCCACHE_DIR}"
  export SCCACHE_DIR
  export RUSTC_WRAPPER="$(command -v sccache)"

  sccache --start-server >/dev/null 2>&1 || true
  echo "[with_sccache] using ${RUSTC_WRAPPER}, dir=${SCCACHE_DIR}"

  out_file="$(mktemp)"
  err_file="$(mktemp)"
  set +e
  "$@" >"${out_file}" 2>"${err_file}"
  status=$?
  set -e

  cat "${out_file}"
  cat "${err_file}" >&2

  if [ "${status}" -ne 0 ] && grep -q "sccache: error:" "${err_file}"; then
    echo "[with_sccache] wrapper failed, retrying without sccache"
    unset RUSTC_WRAPPER
    rm -f "${out_file}"
    rm -f "${err_file}"
    exec "$@"
  fi

  rm -f "${out_file}"
  rm -f "${err_file}"
  exit "${status}"
fi

echo "[with_sccache] sccache not found, building without cache wrapper"
exec "$@"
