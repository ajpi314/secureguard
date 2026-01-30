FROM node:22-bookworm-slim

WORKDIR /app
ENV NODE_ENV=production

RUN apt-get update \
  && apt-get install -y --no-install-recommends python3 make g++ \
  && rm -rf /var/lib/apt/lists/*

COPY backend/package.json backend/package-lock.json ./
RUN npm ci --omit=dev

COPY backend/src ./src

RUN mkdir -p /data/backups /data/downloads \
  && chown -R node:node /data

USER node
EXPOSE 4000
CMD ["node", "src/index.js"]
