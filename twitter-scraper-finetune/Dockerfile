FROM node:20-slim AS builder

ENV PUPPETEER_SKIP_CHROMIUM_DOWNLOAD=true \
    PUPPETEER_EXECUTABLE_PATH=/usr/bin/chromium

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
    && rm -rf /var/lib/apt/lists/* && \
    groupadd -r scraper && useradd -r -g scraper -m -d /home/scraper scraper && \
    mkdir -p /app/node_modules/.cache && \
    chown -R scraper:scraper /app

WORKDIR /app

COPY --chown=scraper:scraper package*.json ./
RUN npm ci

# Development stage
FROM builder AS dev

COPY --chown=scraper:scraper . .

# Expose port
EXPOSE 3000

USER scraper

# Start development server
CMD ["npm", "run", "server:dev"]

# Production stage
FROM builder AS prod

COPY --chown=scraper:scraper . .

# Expose port
EXPOSE 3000

USER scraper

# Start production server
CMD ["npm", "run", "server"] 