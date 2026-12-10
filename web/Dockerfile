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
ENV PRISMA_CLI_BINARY_TARGETS=debian-openssl-3.0.x
RUN npx prisma generate --schema=../app/prisma/schema.prisma && npm run build

FROM node:20-bookworm-slim AS runner
WORKDIR /app

RUN apt-get update \
 && apt-get install -y --no-install-recommends openssl ca-certificates \
 && rm -rf /var/lib/apt/lists/*

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3005
ENV HOSTNAME=0.0.0.0
ENV NODE_OPTIONS=--max-old-space-size=288
ENV PRISMA_CLI_BINARY_TARGETS=debian-openssl-3.0.x

# Next standalone mirrors package path: .next/standalone/web/server.js (repo root build context).
COPY --from=builder /src/web/.next/standalone/web ./
COPY --from=builder /src/web/.next/static ./.next/static
COPY --from=builder /src/web/public ./public
COPY --from=builder /src/app/prisma ./prisma
COPY --from=builder /src/web/node_modules/.prisma ./node_modules/.prisma
COPY --from=builder /src/web/node_modules/@prisma ./node_modules/@prisma
COPY --from=builder /src/web/node_modules/prisma ./node_modules/prisma
COPY docker/web-entrypoint.sh /entrypoint.sh
RUN chmod +x /entrypoint.sh \
 && mkdir -p public/listings/web public/avatars public/uploads/listings public/uploads/avatars \
 && node ./node_modules/prisma/build/index.js generate --schema=./prisma/schema.prisma \
 && set -e; \
    ALIAS="$(grep -Roh '@prisma/client-[a-f0-9]\{16\}' .next/server/chunks 2>/dev/null | sed 's|@prisma/||' | head -1)"; \
    if [ -n "$ALIAS" ]; then ln -sfn client "node_modules/@prisma/$ALIAS"; echo "linked node_modules/@prisma/$ALIAS -> client"; fi
EXPOSE 3005
ENTRYPOINT ["/entrypoint.sh"]
