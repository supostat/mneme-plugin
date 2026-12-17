#!/bin/sh

script_directory=${0%/*}

if command -v node >/dev/null 2>&1; then
  exec node "$script_directory/design-lint.mjs" --hook
fi

no_node_marker="$HOME/.mneme/design-lint-no-node"
[ -f "$no_node_marker" ] && exit 0
mkdir -p "$HOME/.mneme" 2>/dev/null
: > "$no_node_marker" 2>/dev/null
printf '%s' '{"systemMessage":"design-lint is not running: no node on PATH. Install Node.js to enable the mneme design advisory hook; this notice appears once."}'
