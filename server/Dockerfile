# syntax=docker/dockerfile:1

# ==============================================================================
# Stage 1: deps - Install all dependencies (including devDeps for tsc build)
# ==============================================================================
FROM node:20-alpine AS deps
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

# ==============================================================================
# Stage 2: build - Compile TypeScript modules (src/ -> dist/) & prune devDeps
# ==============================================================================
FROM deps AS build
WORKDIR /app

COPY tsconfig.json ./
COPY src ./src
COPY scripts ./scripts

RUN npm run build && npm prune --omit=dev

# ==============================================================================
# Stage 3: runtime - Minimal non-root production image for API & Worker
# Justification for shared API/Worker image:
#   Both server/src/index.js (API) and server/src/worker.js (BullMQ worker)
#   share identical Mongoose schemas, dist/ TypeScript modules, and packages.
#   A single image with an entrypoint argument ("api" | "worker") guarantees
#   zero schema drift and cuts build/storage overhead in half.
# ==============================================================================
FROM node:20-alpine AS runtime
WORKDIR /app

ENV NODE_ENV=production
ENV PORT=5000

COPY --from=build /app/package.json ./package.json
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY --from=build /app/src ./src
COPY --from=build /app/scripts ./scripts
COPY docker-entrypoint.sh /usr/local/bin/docker-entrypoint.sh

# Normalize line endings in case host checkout uses CRLF, and set permissions
RUN tr -d '\r' < /usr/local/bin/docker-entrypoint.sh > /tmp/docker-entrypoint.sh \
    && mv /tmp/docker-entrypoint.sh /usr/local/bin/docker-entrypoint.sh \
    && chmod +x /usr/local/bin/docker-entrypoint.sh \
    && chown -R node:node /app

USER node

EXPOSE 5000

HEALTHCHECK --interval=15s --timeout=5s --start-period=15s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:' + (process.env.PORT || 5000) + '/health').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

ENTRYPOINT ["/usr/local/bin/docker-entrypoint.sh"]
CMD ["api"]
