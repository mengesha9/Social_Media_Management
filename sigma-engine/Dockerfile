# Use Node.js 20 Alpine for smaller image size
FROM node:20-alpine AS base

# Install dependencies only when needed
FROM base AS deps
RUN apk add --no-cache libc6-compat
WORKDIR /app

# Copy workspace root files
COPY pnpm-lock.yaml package.json pnpm-workspace.yaml tsconfig.json ./

# Copy workspace packages that sigma-engine depends on
COPY packages/db ./packages/db/
COPY packages/encryption ./packages/encryption/
# Ensure the full controller package is available (tsconfig, src, package.json)
COPY packages/promptlayer-controller ./packages/promptlayer-controller/
COPY packages/llm ./packages/llm/
COPY packages/logger ./packages/logger/
COPY packages/twitter-oauth ./packages/twitter-oauth/
COPY packages/reddit-oauth ./packages/reddit-oauth/
COPY packages/schemas ./packages/schemas/
COPY packages/promptlayer-integration ./packages/promptlayer-integration/

# Copy sigma-engine package files
COPY sigma-engine/package.json sigma-engine/tsconfig.json ./sigma-engine/

# Install pnpm and dependencies
RUN corepack enable pnpm && pnpm install --frozen-lockfile

# Build stage
FROM base AS builder
WORKDIR /app

# Copy all files from deps stage
COPY --from=deps /app ./

# Copy sigma-engine source code
COPY sigma-engine/src ./sigma-engine/src/

# Build workspace packages first from the root (proper workspace context)
RUN corepack enable pnpm && pnpm run build:packages

# Build sigma-engine last (depends on workspace packages)
RUN corepack enable pnpm && pnpm --filter=sigma-engine run build

# Production stage
FROM base AS runner
WORKDIR /app

# Create non-root user for security
RUN addgroup --system --gid 1001 nodejs
RUN adduser --system --uid 1001 sigma-engine

# Copy built application and the complete pnpm workspace structure
COPY --from=builder --chown=sigma-engine:nodejs /app/sigma-engine/dist ./dist/
COPY --from=builder --chown=sigma-engine:nodejs /app/node_modules ./node_modules/
COPY --from=builder --chown=sigma-engine:nodejs /app/sigma-engine/node_modules ./sigma-engine/node_modules/
COPY --from=builder --chown=sigma-engine:nodejs /app/packages ./packages/
COPY --from=builder --chown=sigma-engine:nodejs /app/sigma-engine/package.json ./package.json

# Create symlinks for module resolution from the dist directory
RUN ln -sf ../../sigma-engine/node_modules /app/dist/sigma-engine/node_modules && \
    ln -sf ../../../node_modules /app/dist/sigma-engine/src/node_modules

# Switch to non-root user
USER sigma-engine

# Expose port 3000
EXPOSE 3000

# Health check
HEALTHCHECK --interval=30s --timeout=10s --start-period=60s --retries=5 \
  CMD node -e "const http = require('http'); http.get('http://localhost:3000/health', (res) => { process.exit(res.statusCode === 200 ? 0 : 1) }).on('error', () => process.exit(1))"

# Start the application from the sigma-engine directory to preserve symlink paths
WORKDIR /app/sigma-engine
CMD ["node", "../dist/sigma-engine/src/index.js"] 