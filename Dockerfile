# Build stage
FROM node:22-alpine AS builder
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
# PUBLIC_* values are compiled into the browser bundle, so they must exist at BUILD time.
# This is the public https URL of server/sync (what a visitor's browser calls), not a docker-internal name.
ARG PUBLIC_SYNC_URL
ENV PUBLIC_SYNC_URL=$PUBLIC_SYNC_URL
RUN test -n "$PUBLIC_SYNC_URL" || (echo "Set the PUBLIC_SYNC_URL build arg" >&2; exit 1)
RUN npm run build

# Run stage. adapter-node externalizes runtime dependencies (ws, qrcode-generator),
# so the runner needs production node_modules; copying `build` alone is not enough.
FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production HOST=0.0.0.0 PORT=3000
COPY --from=builder /app/package.json /app/package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY --from=builder /app/build ./build
USER node
EXPOSE 3000
CMD ["node", "build"]
