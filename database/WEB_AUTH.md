# Web auth + shared database

## Ownership

- **Schema source of truth:** [`app/prisma/schema.prisma`](../app/prisma/schema.prisma)
- **Migrations:** [`app/prisma/migrations/`](../app/prisma/migrations/)
- **Apps:**
  - Telegram Mini App — `app/` (port **3000**)
  - Web (Google) — `web/` (port **3005**, host `web.tradegrnd.com`)

Both apps use the same `DATABASE_URL` (PostgreSQL).

## Identity model

| Concept | Storage |
|--------|---------|
| Profile / balance / listings | `User` (`id`) |
| Telegram login | `User.telegramId` (nullable) + `AuthIdentity(provider='telegram')` |
| Google login | `User.email` + `AuthIdentity(provider='google', providerUserId=Google sub)` |
| Email/password | `User.passwordHash` + `emailVerifiedAt` + `AuthIdentity(provider='credentials')` + `EmailVerificationToken` (Resend 6-digit code) |

Web users are created **without** `telegramId`. Mini App users keep `telegramId` as today.

Account linking (same person, Telegram + Google) is supported by the schema (`AuthIdentity` many-to-one `User`) but not automated in v1.

## Migrate

From `app/`:

```bash
npx prisma migrate deploy
# or during local dev:
npx prisma migrate dev
npx prisma generate
```

Migration `20261209220000_auth_identity_web_google` also backfills `AuthIdentity` rows for existing Telegram users.

## Web env

See [`web/.env.example`](../web/.env.example).

## Deploy sketch

```bash
# DB migrate (from Mini App package — schema owner)
cd app && npx prisma migrate deploy && npx prisma generate

# Web (local without Docker)
cd ../web && npm ci && npm run db:generate && npm run build && npm run start
# → http://0.0.0.0:3005
```

### Docker

Web is part of the default compose stack (`allyouneed-web`, port **3005**).

```bash
# VPS (PostgreSQL on host) — same as Mini App / bot
./docker/up.sh
# or:
docker compose -f docker-compose.yml -f docker-compose.host-db.yml up -d --build

# Local with Postgres in Docker
USE_DOCKER_POSTGRES=1 ./docker/up.sh
```

Only web:

```bash
./docker/compose.sh up -d --build web
```

Nginx example: [`docker/nginx-web.tradegrnd.com.conf.example`](../docker/nginx-web.tradegrnd.com.conf.example).

Google OAuth redirect URIs must include `https://web.tradegrnd.com/api/auth/callback/google`.
