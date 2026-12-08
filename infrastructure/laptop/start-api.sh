#!/usr/bin/env bash
# Runs the backend the way a server would (production mode) on this machine.
# Reads the repo's .env.local like `npm run dev:backend` does.
set -euo pipefail
cd "$(dirname "$0")/../../backend"
export NODE_ENV=production
export PORT="${PORT:-4000}"
exec "${BUN:-$HOME/.bun/bin/bun}" src/index.ts
