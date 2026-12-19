# SiteWorld — production image with Chromium for rendering, audits and screenshots.
# Works on amd64 and arm64 (e.g. Oracle Cloud Ampere): Debian's Chromium is
# used instead of Google Chrome, which has no Linux ARM build.

ARG NODE_VERSION=22

FROM node:${NODE_VERSION}-bookworm-slim AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

FROM deps AS build
WORKDIR /app
COPY . .
# Public address of the deployment. Next.js bakes it into canonical links,
# the sitemap, robots.txt and share-image URLs at build time, so it must be
# known here, not only at runtime (docker-compose passes it from .env).
ARG NEXT_PUBLIC_SITE_URL=
ENV NEXT_PUBLIC_SITE_URL=${NEXT_PUBLIC_SITE_URL}
ENV NEXT_TELEMETRY_DISABLED=1
RUN npm run build

FROM node:${NODE_VERSION}-bookworm-slim AS runner
LABEL org.opencontainers.image.title="SiteWorld" \
      org.opencontainers.image.authors="Alp Tuna <contact@alpt.me>" \
      org.opencontainers.image.source="https://github.com/aalptunaa-ctrl/siteworld"
WORKDIR /app
RUN apt-get update \
  && apt-get install -y --no-install-recommends chromium fonts-liberation fonts-noto-color-emoji fonts-noto-cjk tini ca-certificates \
  && rm -rf /var/lib/apt/lists/*
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    SITEWORLD_DB_PATH=/data/siteworld.db \
    SITEWORLD_BROWSER_PATH=/usr/bin/chromium
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund && npm cache clean --force
COPY --from=build --chown=node:node /app/.next ./.next
COPY --from=build /app/public ./public
COPY next.config.mjs ./
COPY scripts ./scripts
# The app runs as "node": it writes the database to /data, and Next.js writes
# optimized images to .next/cache and refreshed pages to .next/server.
RUN mkdir -p /data .next/cache && chown node:node /data && chown -R node:node .next/cache
USER node
VOLUME ["/data"]
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=40s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3000)+'/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
ENTRYPOINT ["/usr/bin/tini", "--"]
CMD ["sh", "-c", "exec node_modules/.bin/next start -H 0.0.0.0 -p ${PORT}"]
