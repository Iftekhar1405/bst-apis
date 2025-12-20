# ===============================
# Builder stage
# ===============================
FROM node:20-alpine AS builder

ENV NODE_ENV=development

# SWC requires glibc compatibility on Alpine
RUN apk add --no-cache libc6-compat

USER node
WORKDIR /home/node

# Copy dependency manifests
COPY --chown=node:node package*.json ./

# Install ALL deps (including dev)
RUN npm ci

# Ensure SWC is available for Nest build
RUN npm install --no-save @swc/core @swc/cli

# Copy source code
COPY --chown=node:node . .

# Build NestJS
RUN npm run build

# ===============================
# Production stage
# ===============================
FROM node:20-alpine

ENV NODE_ENV=production

RUN apk add --no-cache libc6-compat

USER node
WORKDIR /home/node

# Copy runtime deps only
COPY --from=builder --chown=node:node /home/node/package*.json ./
COPY --from=builder --chown=node:node /home/node/node_modules ./node_modules
COPY --from=builder --chown=node:node /home/node/dist ./dist

# Remove dev dependencies safely
RUN npm prune --omit=dev

EXPOSE 3000

CMD ["node", "dist/server.js"]
