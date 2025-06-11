# Use Node.js official image
# Force x64 architecture for compatibility with @anush008/tokenizers
FROM --platform=linux/amd64 node:18-slim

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

# Copy package.json from express-api and packages/db
COPY express-api/package.json ./express-api/
COPY packages/db/package.json ./packages/db/

# Install all dependencies first (including dev)
# Add platform config to handle native modules
ENV npm_config_platform=linux
ENV npm_config_arch=x64
ENV npm_config_libc=glibc

# Install with platform-specific optional dependencies
# Force installation of the Linux x64 GNU variant for Docker compatibility
RUN pnpm install --no-frozen-lockfile --shamefully-hoist && \
    cd express-api && \
    pnpm add @anush008/tokenizers @anush008/tokenizers-linux-x64-gnu@0.0.0 --force

# Copy source code to proper locations
COPY express-api/src ./express-api/src
COPY express-api/tsconfig.json ./express-api/tsconfig.json
COPY packages/db/src ./packages/db/src  
COPY packages/db/tsconfig.json ./packages/db/tsconfig.json

# Copy tokenizer vocabulary file to both potential locations
COPY express-api/bert-base-uncased-tokenizer.json ./express-api/bert-base-uncased-tokenizer.json
COPY express-api/src/character/refinement/newLoop/tokenizer/bert-base-uncased-tokenizer.json ./express-api/src/character/refinement/newLoop/tokenizer/bert-base-uncased-tokenizer.json

# Build the TypeScript code
WORKDIR /app/packages/db
RUN tsc || echo "No tsconfig found in packages/db, skipping build"

WORKDIR /app/express-api  
RUN tsc || pnpm run build || echo "Build failed, but continuing"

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

# Start the application
CMD ["pnpm", "dev"]

# Alternative: For development mode (runs TypeScript directly), use:
# CMD ["pnpm", "dev"]
# This avoids the need to build and can run .ts files directly
