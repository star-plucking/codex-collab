#!/usr/bin/env sh
# Cross-platform POSIX shim -> delegates to codex_run.mjs (Node.js >= 18)
set -eu

SCRIPT_DIR="$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)"
NODE_BIN="${CODEX_COLLAB_NODE:-}"

if [ -z "$NODE_BIN" ]; then
  if command -v node >/dev/null 2>&1; then
    NODE_BIN="$(command -v node)"
  else
    for candidate in /opt/homebrew/bin/node /usr/local/bin/node /usr/bin/node "$HOME/.volta/bin/node"; do
      if [ -x "$candidate" ]; then
        NODE_BIN="$candidate"
        break
      fi
    done
  fi
fi

if [ -z "$NODE_BIN" ]; then
  echo "Error: Node.js (>= 18) not found in PATH. Install Node.js or set CODEX_COLLAB_NODE." >&2
  exit 127
fi

exec "$NODE_BIN" "$SCRIPT_DIR/codex_run.mjs" "$@"
