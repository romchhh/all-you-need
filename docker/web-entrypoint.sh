#!/bin/sh
# Same Prisma migrate path as mini app (shared app/prisma schema).
set -eu

if [ -z "${TELEGRAM_BOT_TOKEN:-}" ] && [ -n "${TOKEN:-}" ]; then
  export TELEGRAM_BOT_TOKEN="$TOKEN"
fi

wait_for_postgres() {
  case "${DATABASE_URL:-}" in
    postgres://*|postgresql://*) ;;
    *) return 0 ;;
  esac
  host="${POSTGRES_HOST:-postgres}"
  port="${POSTGRES_PORT:-5432}"
  echo "[web] waiting for PostgreSQL at ${host}:${port}..."
  node -e "
    const net = require('net');
    const host = process.env.POSTGRES_HOST || 'postgres';
    const port = Number(process.env.POSTGRES_PORT || 5432);
    const deadline = Date.now() + 120000;
    (function tryConnect() {
      if (Date.now() > deadline) process.exit(1);
      const socket = net.createConnection({ host, port }, () => { socket.end(); process.exit(0); });
      socket.on('error', () => setTimeout(tryConnect, 2000));
    })();
  "
}

run_migrations() {
  case "${DATABASE_URL:-}" in
    postgres://*|postgresql://*)
      SCHEMA="${PRISMA_SCHEMA:-./prisma/schema.prisma}"
      echo "[web] prisma migrate deploy --schema=$SCHEMA ..."
      if ./node_modules/.bin/prisma migrate deploy --schema="$SCHEMA" \
        || node ./node_modules/prisma/build/index.js migrate deploy --schema="$SCHEMA"; then
        echo "[web] migrations applied"
        return 0
      fi
      echo "[web] WARNING: migrate deploy failed — continuing (app may have applied already)"
      ;;
    *)
      echo "[web] non-Postgres DATABASE_URL — skip prisma migrate"
      ;;
  esac
}

wait_for_postgres
run_migrations

echo "[web] next start (PORT=${PORT:-3005})"
exec node server.js
