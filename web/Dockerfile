# TradeGround Web (Google / email auth) — build from repo root:
#   docker build -f web/Dockerfile -t allyouneed-web .
FROM node:20-bookworm-slim AS deps
WORKDIR /src
COPY web/package.json web/package-lock.json* ./web/
COPY app/prisma ./app/prisma
WORKDIR /src/web
RUN npm ci || npm install
RUN npx prisma generate --schema=../app/prisma/schema.prisma

FROM node:20-bookworm-slim AS builder
WORKDIR /src
COPY --from=deps /src/web/node_modules ./web/node_modules
COPY --from=deps /src/app/prisma ./app/prisma
COPY web ./web
WORKDIR /src/web
ARG NEXT_PUBLIC_SITE_URL=https://web.tradegrnd.com
ARG NEXT_PUBLIC_APP_URL=https://tradegrnd.com
ENV NEXT_TELEMETRY_DISABLED=1
ENV NODE_ENV=production
ENV NEXT_PUBLIC_SITE_URL=${NEXT_PUBLIC_SITE_URL}
ENV NEXT_PUBLIC_APP_URL=${NEXT_PUBLIC_APP_URL}
RUN npx prisma generate --schema=../app/prisma/schema.prisma && npm run build

FROM node:20-bookworm-slim AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3005
ENV HOSTNAME=0.0.0.0
ENV NODE_OPTIONS=--max-old-space-size=288
# Next standalone mirrors package path: .next/standalone/web/server.js (repo root build context).
COPY --from=builder /src/web/.next/standalone/web ./
COPY --from=builder /src/web/.next/static ./.next/static
COPY --from=builder /src/web/public ./public
RUN mkdir -p public/listings/web public/avatars public/uploads/listings public/uploads/avatars
EXPOSE 3005
CMD ["node", "server.js"]
