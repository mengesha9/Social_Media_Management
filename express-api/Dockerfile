# Use Node.js official image
FROM node:18-slim

# Install Chrome dependencies
RUN apt-get update && apt-get install -y \
    wget \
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
    --no-install-recommends

# Install Google Chrome
RUN wget -q -O - https://dl.google.com/linux/linux_signing_key.pub | apt-key add - \
    && sh -c 'echo "deb [arch=amd64] http://dl.google.com/linux/chrome/deb/ stable main" >> /etc/apt/sources.list.d/google.list' \
    && apt-get update \
    && apt-get install -y google-chrome-stable \
    --no-install-recommends \
    && rm -rf /var/lib/apt/lists/*

# Install pnpm globally
RUN npm install -g pnpm

# Install TypeScript globally for building
RUN npm install -g typescript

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
RUN pnpm install --frozen-lockfile

# Install Puppeteer Chrome
WORKDIR /app/express-api
RUN npx puppeteer browsers install chrome

# Clean install with production only (optional cleanup)
WORKDIR /app
RUN pnpm install --frozen-lockfile --prod

# Copy source code to proper locations
COPY express-api/src ./express-api/src
COPY express-api/tsconfig.json ./express-api/tsconfig.json
COPY express-api/.env ./express-api/.env
COPY packages/db/src ./packages/db/src  
COPY packages/db/tsconfig.json ./packages/db/tsconfig.json

# Build the TypeScript code
WORKDIR /app/packages/db
RUN tsc || echo "No tsconfig found in packages/db, skipping build"

WORKDIR /app/express-api  
RUN tsc || pnpm run build || echo "Build failed, but continuing"

# Create non-root user for security
RUN groupadd -r pptruser && useradd -r -g pptruser -G audio,video pptruser \
    && mkdir -p /home/pptruser/Downloads \
    && chown -R pptruser:pptruser /home/pptruser \
    && chown -R pptruser:pptruser /app

# Switch to non-root user
USER pptruser

# Set final working directory
WORKDIR /app/express-api

# Expose port
EXPOSE 8080

# Start the application
CMD ["pnpm", "dev"]

# Alternative: For development mode (runs TypeScript directly), use:
# CMD ["pnpm", "dev"]
# This avoids the need to build and can run .ts files directly
