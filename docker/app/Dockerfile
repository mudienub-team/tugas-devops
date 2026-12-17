# Image: tugas-devops-app
# Next.js application (multi-stage build: deps -> builder -> runner).
# Build context is the repository root (see docker-compose.yml).

FROM node:20-alpine AS base

# ---------- Stage 1: install dependencies ----------
FROM base AS deps
# libc6-compat: https://github.com/nodejs/docker-node#nodealpine
RUN apk add --no-cache libc6-compat openssl
WORKDIR /app

COPY package.json package-lock.json* ./
COPY prisma ./prisma/

RUN npm ci

# ---------- Stage 2: build the application ----------
FROM base AS builder
RUN apk add --no-cache openssl
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .

RUN mkdir -p /app/public

# DATABASE_URL is passed in as a build arg and is never hardcoded here
ENV NEXT_TELEMETRY_DISABLED=1
ARG DATABASE_URL
ENV DATABASE_URL=${DATABASE_URL}

RUN npx prisma generate
RUN npm run build

# ---------- Stage 3: production runtime ----------
FROM base AS runner
RUN apk add --no-cache openssl curl
WORKDIR /app

# The image version follows "version" in package.json (passed in as a build arg)
ARG APP_VERSION
LABEL org.opencontainers.image.title="tugas-devops-app" \
  org.opencontainers.image.version="${APP_VERSION}"

# PORT, HOSTNAME and DATABASE_URL are provided at runtime (docker-compose / docker run -e)
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1

# Run as a non-root user
RUN addgroup --system --gid 1001 nodejs
RUN adduser --system --uid 1001 nextjs

RUN mkdir .next
RUN chown nextjs:nodejs .next

# Output file tracing keeps the image small:
# https://nextjs.org/docs/advanced-features/output-file-tracing
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static
COPY --from=builder --chown=nextjs:nodejs /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/prisma ./prisma

USER nextjs

EXPOSE 3000

CMD ["node", "server.js"]
