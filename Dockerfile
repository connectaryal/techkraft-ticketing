
# Multi-stage build for the whole monorepo.
# Targets:
#   build - full workspace with dev dependencies (used to run Prisma migrations)
#   api   - NestJS API (port 8000)
#   web   - Next.js frontend (port 3000)

FROM node:24-alpine AS base
ENV PNPM_HOME=/pnpm
ENV PATH=$PNPM_HOME:$PATH
ENV NEXT_TELEMETRY_DISABLED=1

# openssl is required by the Prisma CLI (schema engine) for migrations.
RUN apk add --no-cache openssl libc6-compat \
  && npm install -g pnpm@11.25.0
WORKDIR /app

# ---------- Install dependencies and build ----------
FROM base AS build
# Baked into the client bundle at build time; it must be reachable from the browser.
ARG NEXT_PUBLIC_API_URL=http://localhost:8000
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL

COPY . .
RUN --mount=type=cache,id=pnpm-store,target=/pnpm/store \
  pnpm install --frozen-lockfile
RUN pnpm build

# ---------- Production dependencies only ----------
FROM build AS prod
RUN --mount=type=cache,id=pnpm-store,target=/pnpm/store \
  CI=true pnpm install --frozen-lockfile --prod --offline

# ---------- API runtime ----------
FROM node:24-alpine AS api
ENV NODE_ENV=production
ENV PORT=8000
WORKDIR /app
COPY --from=prod --chown=node:node /app ./
USER node
WORKDIR /app/apps/api
EXPOSE 8000
CMD ["node", "dist/main.js"]

# ---------- Web runtime ----------
FROM node:24-alpine AS web
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3000
ENV HOSTNAME=0.0.0.0
WORKDIR /app
COPY --from=prod --chown=node:node /app ./
USER node
WORKDIR /app/apps/web
EXPOSE 3000
CMD ["node_modules/.bin/next", "start"]
