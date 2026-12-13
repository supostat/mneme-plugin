#!/bin/sh
set -eu

scripts_dir=$(CDPATH='' cd -- "$(dirname -- "$0")" && pwd)

if ! command -v opencode >/dev/null 2>&1; then
  echo 'run-opencode-guards: пропущено — opencode не найден на PATH'
  exit 0
fi

node "$scripts_dir/check-opencode-contract.mjs"
node "$scripts_dir/check-opencode-live.mjs"
