#!/usr/bin/env bash
# Builds and serves the K1 Portal production build (npm run build + vite preview) from WSL.
# Invoked by serve-local.ps1 on Windows -- see that file for why this is a separate script
# rather than an inline command (WSL's PowerShell interop mangles backslashes and $-expansions
# passed as inline command strings).
set -e

export NVM_DIR="$HOME/.nvm"
# shellcheck disable=SC1091
source "$NVM_DIR/nvm.sh"
nvm use node >/dev/null

cd "$(dirname "${BASH_SOURCE[0]}")"

PORT="${1:-4321}"
npm run build
npx vite preview --port "$PORT" --strictPort --host 127.0.0.1
