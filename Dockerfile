# syntax=docker/dockerfile:1
# Next.js 16 standalone + Prisma on Alpine. Final image: plain alpine with the
# Node.js binary from the official node image (no npm/yarn), the standalone
# server, and a pruned Prisma CLI for `prisma migrate deploy` at start-up.

ARG NODE_IMAGE=node:22-alpine3.22
ARG RUNTIME_IMAGE=alpine:3.22

# ---- build: npm ci (lockfile) + prisma generate + next build + CLI bundle ----
FROM ${NODE_IMAGE} AS build
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1 PRISMA_HIDE_UPDATE_MESSAGE=1
COPY package.json package-lock.json ./
COPY prisma/schema.prisma ./prisma/schema.prisma
RUN npm ci --no-audit --no-fund --cache /tmp/npm-cache && rm -rf /tmp/npm-cache
COPY . .
RUN npx prisma generate \
 && npx next build \
 && node scripts/bundle-prisma-cli.mjs /prisma-cli
# Prisma Client: keep the Node-API library engine for musl, drop edge/wasm/other-DB runtimes.
RUN cd .next/standalone/node_modules \
 && rm -f .prisma/client/libquery_engine-debian-* .prisma/client/query_engine_bg.* \
          .prisma/client/wasm* .prisma/client/edge* .prisma/client/react-native* \
 && find @prisma/client/runtime -type f \( -name '*.wasm-base64.*' -o -name 'query_*' -o -name 'wasm-*' \
      -o -name 'edge*' -o -name 'react-native*' -o -name 'binary*' -o -name 'client.*' -o -name '*.map' \
      -o -name '*.d.ts' -o -name '*.d.mts' \) -delete

# ---- runtime ----------------------------------------------------------------
FROM ${RUNTIME_IMAGE} AS runtime
COPY --from=build /usr/local/bin/node /usr/local/bin/node
COPY --from=build /usr/lib/libstdc++.so.6 /usr/lib/libgcc_s.so.1 /usr/lib/
RUN addgroup -g 1000 -S node && adduser -u 1000 -S -G node -h /app node
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PRISMA_HIDE_UPDATE_MESSAGE=1 \
    CHECKPOINT_DISABLE=1 \
    PRISMA_QUERY_ENGINE_LIBRARY=/app/node_modules/.prisma/client/libquery_engine-linux-musl-openssl-3.0.x.so.node \
    PORT=3000 \
    HOSTNAME=0.0.0.0

COPY --from=build --chown=node:node /app/.next/standalone ./
COPY --from=build --chown=node:node /app/.next/static ./.next/static
COPY --from=build --chown=node:node /app/public ./public
COPY --from=build --chown=node:node /prisma-cli/node_modules /opt/prisma-cli/node_modules
COPY --chown=node:node prisma ./prisma
COPY --chown=node:node server.mjs docker-entrypoint.sh ./

USER node
EXPOSE 3000
HEALTHCHECK --interval=10s --timeout=3s --start-period=30s --retries=3 \
  CMD wget -q -O /dev/null "http://127.0.0.1:${PORT}/health" || exit 1
ENTRYPOINT ["/app/docker-entrypoint.sh"]
CMD ["node", "server.mjs"]
