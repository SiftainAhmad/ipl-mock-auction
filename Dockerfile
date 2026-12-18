# Two stages: the first installs packages, the second is the small image that really runs.
# package.json is copied before the code, so a code change does not reinstall every package.
FROM node:22-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts

FROM node:22-alpine
ENV NODE_ENV=production DATA_DIR=/data
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY package.json ./
COPY server ./server
COPY public ./public
# The app may write to /data only, and never runs as root.
RUN mkdir /data && chown node:node /data
USER node
EXPOSE 3000
# /healthz answers only if the database does. Docker marks the container unhealthy after 3 failures.
HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --start-interval=1s --retries=3 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:3000/healthz').then((r) => process.exit(r.ok ? 0 : 1), () => process.exit(1))"]
# node directly, not "npm start": npm would not pass SIGTERM on, and the clean shutdown would be skipped.
CMD ["node", "--disable-warning=ExperimentalWarning", "server/index.js"]
