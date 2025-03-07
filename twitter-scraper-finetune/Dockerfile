FROM node:20-slim AS builder

# Install dependencies required for Puppeteer
RUN apt-get update && \
    apt-get install -y --no-install-recommends \
    chromium \
    fonts-ipafont-gothic \
    fonts-wqy-zenhei \
    fonts-thai-tlwg \
    fonts-kacst \
    fonts-freefont-ttf \
    libxss1 \
    ca-certificates \
    iputils-ping \
    net-tools \
    dnsutils \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Copy package files
COPY package*.json ./

# Install dependencies
RUN npm ci

# Copy source code
COPY . .

# Development stage
FROM builder AS dev

RUN groupadd -r scraper && useradd -r -g scraper -m -d /home/scraper scraper

RUN mkdir -p /app/node_modules/.cache && \
    chown -R scraper:scraper /app

# Set environment variables for Puppeteer
ENV PUPPETEER_SKIP_CHROMIUM_DOWNLOAD=true \
    PUPPETEER_EXECUTABLE_PATH=/usr/bin/chromium

# Expose port
EXPOSE 3000

USER scraper

# Start development server
CMD ["npm", "run", "server:dev"]

# Production stage
FROM builder AS prod

RUN groupadd -r scraper && useradd -r -g scraper -m -d /home/scraper scraper

RUN mkdir -p /app/node_modules/.cache && \
    chown -R scraper:scraper /app

# Set environment variables for Puppeteer
ENV PUPPETEER_SKIP_CHROMIUM_DOWNLOAD=true \
    PUPPETEER_EXECUTABLE_PATH=/usr/bin/chromium

# Expose port
EXPOSE 3000

USER scraper

# Start production server
CMD ["npm", "run", "server"] 