# syntax=docker/dockerfile:1

# ==============================================================================
# Stage 1: build - Install dependencies and produce Vite production bundle
# ==============================================================================
FROM node:20-alpine AS build
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

ARG VITE_API_URL=
ARG VITE_SOCKET_DELTA_SYNC=false
ENV VITE_API_URL=$VITE_API_URL
ENV VITE_SOCKET_DELTA_SYNC=$VITE_SOCKET_DELTA_SYNC

COPY index.html vite.config.js tailwind.config.js postcss.config.js ./
COPY public ./public
COPY src ./src

RUN npm run build

# ==============================================================================
# Stage 2: runtime - Non-root nginx serving SPA static files
# ==============================================================================
FROM nginxinc/nginx-unprivileged:1.27-alpine AS runtime

COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html

# nginx-unprivileged runs as non-root UID 101 by default on port 8080
USER 101

EXPOSE 8080

HEALTHCHECK --interval=15s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -q -O /dev/null http://127.0.0.1:8080/ || exit 1
