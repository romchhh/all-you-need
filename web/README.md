# TradeGround Web

Окрема веб-версія маркетплейсу (Google login), спільна PostgreSQL з Mini App / ботом.

| | |
|--|--|
| Dev | `npm run dev` → http://localhost:3005 |
| Docker | `./docker/compose.sh up -d --build web` → :3005 |
| Prod host | `web.tradegrnd.com` |
| Schema | `../app/prisma/schema.prisma` |

## Setup

Один `.env` на весь проєкт — у **корені** репо (`../.env.example`).

```bash
# з кореня
cp .env.example .env   # якщо ще немає
# заповни AUTH_SECRET, AUTH_GOOGLE_*, TOKEN, …

cd web
ln -sf ../.env .env.local   # для локального next dev
npm install
npm run db:generate
npm run dev
```

Google Cloud Console → OAuth client → redirect URIs:

- `http://localhost:3005/api/v1/auth/google/callback`
- `https://web.tradegrnd.com/api/v1/auth/google/callback`

See also [`../database/WEB_AUTH.md`](../database/WEB_AUTH.md).
