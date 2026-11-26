#!/bin/sh
# Runs migrations (and the optional demo seed) before the server starts.
set -eu

if [ -z "${DATABASE_URL:-}" ]; then
  echo '{"level":"error","msg":"DATABASE_URL is not set"}' >&2
  exit 1
fi

node /opt/prisma-cli/node_modules/prisma/build/index.js migrate deploy --schema prisma/schema.prisma
node prisma/seed.mjs

# exec: the server replaces this shell as PID 1 and receives SIGTERM directly.
exec "$@"
