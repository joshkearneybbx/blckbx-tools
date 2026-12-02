# Standalone Next.js image for Coolify (or any Docker host).
# pnpm comes from corepack at the version pinned in package.json ("packageManager").
FROM node:24-alpine AS base
ENV COREPACK_ENABLE_DOWNLOAD_PROMPT=0
RUN corepack enable

FROM base AS deps
WORKDIR /app
# pnpm-workspace.yaml holds the approved install scripts (allowBuilds).
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile

FROM base AS build
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1
# Type-checking needs more than Node's default ~2 GB heap inside the container.
ENV NODE_OPTIONS=--max-old-space-size=4096
RUN pnpm build

FROM node:24-alpine AS run
WORKDIR /app
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
# Listen on every interface, IPv4 and IPv6: Docker sets HOSTNAME to the container
# id, which would make Next listen only on that address, and Alpine's "localhost"
# is IPv6 first (Coolify's health check uses it).
ENV HOSTNAME=::
ENV PORT=3000
COPY --from=build /app/.next/standalone ./
COPY --from=build /app/.next/static ./.next/static
COPY --from=build /app/public ./public
# AI helper instructions are read from disk at run time.
COPY --from=build /app/skills ./skills
# Database migrations, applied on start-up by instrumentation.ts.
COPY --from=build /app/drizzle ./drizzle
EXPOSE 3000
CMD ["node", "server.js"]
