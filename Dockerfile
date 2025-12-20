# ===============================
# Builder stage
# ===============================
FROM node:20-alpine AS builder

ENV NODE_ENV=build

# Use non-root user
USER node
WORKDIR /home/node

# Copy dependency files first (better caching)
COPY --chown=node:node package*.json ./

# Install dependencies
RUN npm ci

# Copy application source
COPY --chown=node:node . .

# Build the NestJS app
RUN npm run build && npm prune --production

# ===============================
# Production stage
# ===============================
FROM node:20-alpine

ENV NODE_ENV=production

# Use non-root user
USER node
WORKDIR /home/node

# Copy only what is needed for runtime
COPY --from=builder --chown=node:node /home/node/package*.json ./
COPY --from=builder --chown=node:node /home/node/node_modules ./node_modules
COPY --from=builder --chown=node:node /home/node/dist ./dist

# Expose app port (optional but good practice)
EXPOSE 3000

# Start the app
CMD ["node", "dist/server.js"]
