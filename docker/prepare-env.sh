#!/bin/sh
# Готує кореневий .env (не перезаписує існуючий).
set -eu

ROOT="$(CDPATH= cd -- "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

if [ ! -f "$ROOT/.env" ]; then
  if [ -f "$ROOT/.env.development" ]; then
    cp "$ROOT/.env.development" "$ROOT/.env"
    echo "[prepare-env] created .env from .env.development"
  elif [ -f "$ROOT/.env.example" ]; then
    cp "$ROOT/.env.example" "$ROOT/.env"
    echo "[prepare-env] created .env from .env.example"
  elif [ -f "$ROOT/bot/.env" ]; then
    ln -sf bot/.env "$ROOT/.env"
    echo "[prepare-env] linked .env -> bot/.env (legacy)"
  fi
fi

mkdir -p \
  "$ROOT/app/public/listings/web" \
  "$ROOT/app/public/avatars" \
  "$ROOT/app/public/business" \
  "$ROOT/web/public/uploads/listings" \
  "$ROOT/web/public/uploads/avatars" \
  "$ROOT/database/backups" \
  "$ROOT/bot/parser/sessions" \
  "$ROOT/bot/logs"

ensure_compose_file() {
  env_file="$ROOT/.env"
  if [ ! -f "$env_file" ]; then
    return 0
  fi
  if grep -q '^COMPOSE_FILE=' "$env_file" 2>/dev/null; then
    return 0
  fi
  {
    echo ""
    echo "COMPOSE_FILE=docker-compose.yml:docker-compose.host-db.yml"
  } >> "$env_file"
  echo "[prepare-env] appended COMPOSE_FILE to .env"
}

ensure_compose_file

echo "[prepare-env] ready — active file: $ROOT/.env"
echo "[prepare-env] switch: cp .env.development .env   OR   cp .env.production .env"
