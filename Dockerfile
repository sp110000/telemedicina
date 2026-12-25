FROM node:22-alpine AS base
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1

FROM base AS compilacion
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build && npm prune --omit=dev && rm -rf .next/cache

FROM base
# pg_dump y pg_restore de la misma versión que la base; tar de GNU para los respaldos.
RUN apk add --no-cache postgresql17-client tar
COPY --from=compilacion --chown=node:node /app/package.json /app/package-lock.json /app/tsconfig.json /app/next.config.ts /app/servidor.ts ./
COPY --from=compilacion --chown=node:node /app/node_modules ./node_modules
COPY --from=compilacion --chown=node:node /app/.next ./.next
COPY --from=compilacion --chown=node:node /app/src ./src
COPY --from=compilacion --chown=node:node /app/scripts ./scripts
COPY --from=compilacion --chown=node:node /app/drizzle ./drizzle
RUN mkdir -p /datos/archivos /respaldos .correos && chown -R node:node /datos /respaldos .correos /app
USER node
ENV NODE_ENV=production DIR_ARCHIVOS=/datos/archivos DIR_RESPALDOS=/respaldos PORT=3000
EXPOSE 3000
HEALTHCHECK --interval=15s --timeout=4s --start-period=40s CMD wget -qO- http://127.0.0.1:3000/api/salud || exit 1
CMD ["sh", "-c", "node --import tsx scripts/migrar.ts && node --import tsx scripts/iniciar.ts && exec node --import tsx servidor.ts"]
