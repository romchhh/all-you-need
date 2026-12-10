#!/bin/sh
# Same Prisma migrate path as mini app (shared app/prisma schema).
# Wait host is taken from DATABASE_URL (host PG = 127.0.0.1, docker PG = postgres).
set -eu

if [ -z "${TELEGRAM_BOT_TOKEN:-}" ] && [ -n "${TOKEN:-}" ]; then
  export TELEGRAM_BOT_TOKEN="$TOKEN"
fi

wait_for_postgres() {
  case "${DATABASE_URL:-}" in
    postgres://*|postgresql://*) ;;
    *) return 0 ;;
  esac

  # Prefer explicit POSTGRES_HOST; else parse from DATABASE_URL; else "postgres"
  resolved="$(
    node -e "
      const raw = process.env.DATABASE_URL || '';
      let host = process.env.POSTGRES_HOST || '';
      let port = process.env.POSTGRES_PORT || '';
      try {
        const u = new URL(raw.replace(/^postgresql:/i, 'postgres:'));
        if (!host) host = u.hostname || 'postgres';
        if (!port) port = u.port || '5432';
      } catch {
        if (!host) host = 'postgres';
        if (!port) port = '5432';
      }
      process.stdout.write(host + ' ' + port);
    "
  )"
  host="${resolved%% *}"
  port="${resolved#* }"
  echo "[web] waiting for PostgreSQL at ${host}:${port}..."
  POSTGRES_HOST="$host" POSTGRES_PORT="$port" node -e "
    const net = require('net');
    const host = process.env.POSTGRES_HOST;
    const port = Number(process.env.POSTGRES_PORT || 5432);
    const deadline = Date.now() + 120000;
    (function tryConnect() {
      if (Date.now() > deadline) {
        console.error('[web] PostgreSQL not reachable at ' + host + ':' + port);
        process.exit(1);
      }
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
      if node ./node_modules/prisma/build/index.js migrate deploy --schema="$SCHEMA"; then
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
