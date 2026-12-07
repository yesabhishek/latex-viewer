# syntax=docker/dockerfile:1

# Self-hosted LaTeX Viewer: the editor plus the Tectonic compiler in one container.
#
#   docker compose up -d            # then open http://localhost:3000
#
# The build downloads a static Tectonic binary for the target CPU (amd64 or arm64), compiles a
# few documents to pre-fill its TeX package cache, and builds Next.js in self-hosted mode: no
# daily limits, no license checks, no billing pages.

ARG NODE_VERSION=24

FROM node:${NODE_VERSION}-bookworm-slim AS build
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1 \
    SELF_HOSTED=true \
    NEXT_OUTPUT=standalone

COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

COPY . .
# Tectonic fetches TeX packages over HTTPS while warming its cache.
RUN apt-get update \
 && apt-get install -y --no-install-recommends ca-certificates \
 && rm -rf /var/lib/apt/lists/*
RUN node scripts/install-vercel-tectonic.mjs \
 && node scripts/warm-tectonic-cache.mjs \
 && mkdir -p node_modules/.cache/tectonic \
 && npm run build

FROM node:${NODE_VERSION}-bookworm-slim AS runtime
# fontconfig lets Tectonic look up fonts without warnings (fontspec documents use it).
RUN apt-get update \
 && apt-get install -y --no-install-recommends ca-certificates fontconfig \
 && rm -rf /var/lib/apt/lists/*

WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    HOSTNAME=0.0.0.0 \
    TECTONIC_PATH=/app/vendor/bin/tectonic \
    XDG_CACHE_HOME=/app/.cache

COPY --from=build --chown=node:node /app/.next/standalone ./
COPY --from=build --chown=node:node /app/.next/static ./.next/static
COPY --from=build --chown=node:node /app/public ./public
COPY --from=build --chown=node:node /app/vendor/bin ./vendor/bin
# The warmed TeX package cache. Mount a volume here to keep packages fetched later as well.
COPY --from=build --chown=node:node /app/node_modules/.cache/tectonic ./.cache

USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3000)+'/').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"

CMD ["node", "server.js"]
