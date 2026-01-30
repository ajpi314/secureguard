# Stage 1: Builder (Dependencies)
FROM node:18-alpine AS builder
WORKDIR /app
COPY package*.json ./
# Install ALL deps (including dev for potential build scripts)
RUN npm ci

# Stage 2: Production Runner
FROM node:18-alpine
WORKDIR /app
ENV NODE_ENV=production

# Install only production deps to keep image small
COPY package*.json ./
RUN npm ci --only=production && npm cache clean --force

# Copy source code
COPY . .

# Security: Run as non-root user
USER node

EXPOSE 4000

CMD ["node", "src/index.js"]
