# =================================
# Compurest Web — Dockerfile
# Multi-stage: build clients → serve with Node
# =================================

# Stage 1: Build frontend clients
FROM node:20-alpine AS builder

WORKDIR /app

# Copy all package.json files
COPY package.json ./
COPY server/package.json ./server/
COPY client/package.json ./client/
COPY client-app/package.json ./client-app/
COPY waiter-app/package.json ./waiter-app/

# Install all dependencies
RUN npm run install:all 2>/dev/null || (cd server && npm install && cd ../client && npm install && cd ../client-app && npm install && cd ../waiter-app && npm install)

# Copy source
COPY . .

# Build clients
RUN cd client && npm run build
RUN cd client-app && npm run build
RUN cd waiter-app && npm run build

# Stage 2: Production image
FROM node:20-alpine AS production

WORKDIR /app

# Copy server
COPY --from=builder /app/server ./server
COPY --from=builder /app/server/.env ./server/.env

# Copy built clients
COPY --from=builder /app/client/dist ./client/dist
COPY --from=builder /app/client-app/dist ./client-app/dist
COPY --from=builder /app/waiter-app/dist ./waiter-app/dist

# Install production dependencies only
RUN cd server && npm install --omit=dev

# Create data directory for SQLite
RUN mkdir -p /app/data /app/logs

# Environment
ENV NODE_ENV=production
ENV PORT=3001

EXPOSE 3001

HEALTHCHECK --interval=30s --timeout=10s --start-period=5s --retries=3 \
  CMD wget -q --spider http://localhost:3001/api/health || exit 1

WORKDIR /app/server
CMD ["node", "src/index.js"]
