# Use Node.js official image
FROM node:20-slim

# Install Chromium dependencies and Chromium
RUN apt-get update && apt-get install -y \
    wget \
    curl \
    gnupg \
    ca-certificates \
    procps \
    libxss1 \
    libgconf-2-4 \
    libxrandr2 \
    libasound2 \
    libpangocairo-1.0-0 \
    libatk1.0-0 \
    libcairo-gobject2 \
    libgtk-3-0 \
    libgdk-pixbuf2.0-0 \
    libxcomposite1 \
    libxcursor1 \
    libxdamage1 \
    libxi6 \
    libxtst6 \
    libnss3 \
    libcups2 \
    libxss1 \
    libxrandr2 \
    libasound2 \
    libpangocairo-1.0-0 \
    libatk1.0-0 \
    libcairo-gobject2 \
    libdrm2 \
    libxkbcommon0 \
    libatspi2.0-0 \
    fonts-liberation \
    libu2f-udev \
    libvulkan1 \
    chromium \
    --no-install-recommends \
    && rm -rf /var/lib/apt/lists/*

# Create non-root user early for better security
RUN groupadd -r pptruser && useradd -r -g pptruser -G audio,video pptruser \
    && mkdir -p /home/pptruser/Downloads \
    && mkdir -p /home/pptruser/.cache \
    && chown -R pptruser:pptruser /home/pptruser

# Install pnpm and TypeScript globally
RUN npm install -g pnpm typescript

# Set working directory
WORKDIR /app

# Copy workspace configuration files
COPY pnpm-workspace.yaml ./
COPY package.json ./
COPY pnpm-lock.yaml ./
COPY tsconfig.json ./

# Copy package.json from express-api and workspace packages
COPY express-api/package.json ./express-api/
COPY packages/db/package.json ./packages/db/
COPY packages/encryption/package.json ./packages/encryption/
COPY packages/promptlayer-controller/package.json ./packages/promptlayer-controller/
COPY packages/promptlayer-integration/package.json ./packages/promptlayer-integration/
COPY packages/llm/package.json ./packages/llm/
COPY packages/logger/package.json ./packages/logger/
COPY packages/trpc/package.json ./packages/trpc/
COPY packages/schemas/package.json ./packages/schemas/
COPY packages/twitter-oauth/package.json ./packages/twitter-oauth/
COPY packages/reddit-oauth/package.json ./packages/reddit-oauth/
COPY sigma-engine/package.json ./sigma-engine/

# Install all dependencies first (including dev)
# Add platform config to handle native modules
ENV npm_config_platform=linux
ENV npm_config_arch=x64
ENV npm_config_libc=glibc

# Install dependencies (including dev) for the configured platform
RUN pnpm install --no-frozen-lockfile --shamefully-hoist

# Copy source code to proper locations
COPY express-api/src ./express-api/src
COPY express-api/tsconfig.json ./express-api/tsconfig.json
COPY packages/db/src ./packages/db/src  
COPY packages/db/tsconfig.json ./packages/db/tsconfig.json
COPY packages/encryption/src ./packages/encryption/src
COPY packages/encryption/tsconfig.json ./packages/encryption/tsconfig.json
# Copy the whole controller package to ensure tsconfig and any assets are present
COPY packages/promptlayer-controller ./packages/promptlayer-controller/
COPY packages/llm/src ./packages/llm/src
COPY packages/llm/tsconfig.json ./packages/llm/tsconfig.json
COPY packages/logger/src ./packages/logger/src
COPY packages/logger/tsconfig.json ./packages/logger/tsconfig.json
COPY packages/trpc/src ./packages/trpc/src
COPY packages/trpc/tsconfig.json ./packages/trpc/tsconfig.json
COPY packages/schemas/src ./packages/schemas/src
COPY packages/schemas/tsconfig.json ./packages/schemas/tsconfig.json
COPY packages/twitter-oauth/src ./packages/twitter-oauth/src
COPY packages/twitter-oauth/tsconfig.json ./packages/twitter-oauth/tsconfig.json
COPY packages/twitter-oauth/tsup.config.ts ./packages/twitter-oauth/tsup.config.ts

# Copy promptlayer-integration source (needed by sigma-engine)
COPY packages/promptlayer-integration/src ./packages/promptlayer-integration/src
COPY packages/promptlayer-integration/tsconfig.json ./packages/promptlayer-integration/tsconfig.json

# Copy reddit-oauth source (needed by sigma-engine)
COPY packages/reddit-oauth/src ./packages/reddit-oauth/src
COPY packages/reddit-oauth/tsconfig.json ./packages/reddit-oauth/tsconfig.json
COPY packages/reddit-oauth/tsup.config.ts ./packages/reddit-oauth/tsup.config.ts

# Copy sigma-engine source (needed for LinkedIn scraper import)
COPY sigma-engine/src ./sigma-engine/src
COPY sigma-engine/package.json ./sigma-engine/package.json
COPY sigma-engine/tsconfig.json ./sigma-engine/tsconfig.json

# Copy LinkedIn cookies for scraper functionality
COPY express-api/linkedin-cookies ./express-api/linkedin-cookies

# # Copy tokenizer vocabulary file to both potential locations
# COPY express-api/bert-base-uncased-tokenizer.json ./express-api/bert-base-uncased-tokenizer.json
# COPY express-api/src/character/bert/bert-base-uncased-tokenizer.json ./express-api/src/character/bert/bert-base-uncased-tokenizer.json

# Build the TypeScript code for workspace packages first
# Build in dependency order: logger first, then others that depend on it
WORKDIR /app/packages/logger
RUN tsc

WORKDIR /app/packages/db
RUN tsc && npx tsc-alias

WORKDIR /app/packages/schemas
RUN tsc

WORKDIR /app/packages/encryption
RUN tsc

WORKDIR /app/packages/promptlayer-controller
RUN tsc && npx tsc-alias

WORKDIR /app/packages/llm
RUN tsc && npx tsc-alias

WORKDIR /app/packages/trpc
RUN tsc

WORKDIR /app/packages/twitter-oauth
RUN pnpm run build

WORKDIR /app/packages/reddit-oauth
RUN pnpm run build

WORKDIR /app/packages/promptlayer-integration
RUN tsc && npx tsc-alias

WORKDIR /app/express-api  
RUN pnpm run build

# Copy static assets that TypeScript doesn't handle

# Create test data directory and empty PDF file
RUN mkdir -p ./test/data && \
    touch ./test/data/05-versions-space.pdf

# Give ownership of the entire app directory to pptruser BEFORE switching users
RUN chown -R pptruser:pptruser /app

# Switch to non-root user
USER pptruser

# Configure Puppeteer to use the installed Chromium
WORKDIR /app/express-api
ENV PUPPETEER_EXECUTABLE_PATH=/usr/bin/chromium
ENV PUPPETEER_SKIP_CHROMIUM_DOWNLOAD=true

# Verify Chromium installation
RUN which chromium || echo "Chromium executable not found in PATH"

# Set final working directory
WORKDIR /app/express-api

# Expose port
EXPOSE 8080



# Create .env file if it doesn't exist (for development)
RUN echo "# Environment variables are set via docker-compose" > .env

# Start the application in production mode
CMD ["pnpm", "start"]

# Alternative: For development mode (runs TypeScript directly), use:
# CMD ["pnpm", "dev"]
# This avoids the need to build and can run .ts files directly
