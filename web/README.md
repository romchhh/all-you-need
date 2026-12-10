# TradeGround Web

Окрема веб-версія маркетплейсу (Google login), спільна PostgreSQL з Mini App / ботом.

| | |
|--|--|
| Dev | `npm run dev` → http://localhost:3005 |
| Docker | `./docker/compose.sh up -d --build web` → :3005 |
| Prod host | `web.tradegrnd.com` |
| Schema | `../app/prisma/schema.prisma` |

## Setup

```bash
cd web
cp .env.example .env.local
# fill DATABASE_URL, AUTH_SECRET, AUTH_GOOGLE_ID, AUTH_GOOGLE_SECRET
npm install
npm run db:generate
npm run dev
```

Google Cloud Console → OAuth client → redirect URIs:

- `http://localhost:3005/api/auth/callback/google`
- `https://web.tradegrnd.com/api/auth/callback/google`

See also [`../database/WEB_AUTH.md`](../database/WEB_AUTH.md).
