# Use Node.js LTS version
FROM node:20-alpine AS builder

# Install pnpm
RUN corepack enable && corepack prepare pnpm@latest --activate

# Set working directory
WORKDIR /app

# Copy workspace configuration and lockfile from root
COPY ../package.json ../pnpm-workspace.yaml ../pnpm-lock.yaml ./

# Copy only the needed directories
COPY packages/db packages/db
COPY express-api express-api

# Install dependencies and build
RUN pnpm install --frozen-lockfile
RUN pnpm run --filter express-api build

# Production stage
FROM node:20-alpine

# Install pnpm
RUN corepack enable && corepack prepare pnpm@latest --activate

# Set working directory
WORKDIR /app

# Copy workspace config and package files from root
COPY ../package.json ../pnpm-workspace.yaml ../pnpm-lock.yaml ./
COPY express-api/package.json ./express-api/
COPY packages/db/package.json ./packages/db/

# Copy built files from builder
COPY --from=builder /app/express-api/dist ./express-api/dist
COPY --from=builder /app/packages/db/dist ./packages/db/dist

# Install production dependencies only
RUN pnpm install --prod --frozen-lockfile

# Expose the port the app runs on
EXPOSE 8081

# Start the application
CMD ["pnpm", "--filter", "express-api", "start"] 