FROM node:24.18.0-bookworm-slim@sha256:6f7b03f7c2c8e2e784dcf9295400527b9b1270fd37b7e9a7285cf83b6951452d AS build

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts

COPY tsconfig*.json vite.config.mjs ./
COPY scripts/build.js ./scripts/build.js
COPY src ./src

RUN npm run build

FROM node:24.18.0-bookworm-slim@sha256:6f7b03f7c2c8e2e784dcf9295400527b9b1270fd37b7e9a7285cf83b6951452d AS production-deps

WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts

FROM node:24.18.0-bookworm-slim@sha256:6f7b03f7c2c8e2e784dcf9295400527b9b1270fd37b7e9a7285cf83b6951452d AS runtime

ARG RELEASE_COMMIT
ARG RELEASE_ARTIFACT_SHA256

LABEL org.opencontainers.image.revision="${RELEASE_COMMIT}" \
    com.tetris.release.artifact-sha256="${RELEASE_ARTIFACT_SHA256}"

WORKDIR /app
ENV NODE_ENV=production
ENV PORT=5500

COPY --from=production-deps /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist

COPY --chmod=0444 serving-models/model.json serving-models/weights.f32 /run/tetris-models/
RUN chmod 0555 /run/tetris-models && cd /run/tetris-models && printf '%s  %s\n' \
    b5b896242d7ea34b9956013880450e9732115fcc8c556e21312783bda09e5a56 model.json \
    41c285b9bd1b224034e614e020e786f8d54730a02da44748e7e9b3b0dec94254 weights.f32 | sha256sum -c -
ENV PVE_CNN_ENABLED=1

RUN mkdir -p /app/data/logs && chown node:node /app/data/logs

USER node
EXPOSE 5500
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
    CMD ["node", "-e", "fetch('http://127.0.0.1:' + (process.env.PORT || 5500) + '/').then((response) => process.exit(response.ok ? 0 : 1)).catch(() => process.exit(1))"]
CMD ["node", "dist/server/app.js"]
