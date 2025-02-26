# syntax=docker/dockerfile:1.4
FROM --platform=linux/amd64 node:23.1.0-slim AS builder

ENV DEBIAN_FRONTEND=noninteractive
ENV PNPM_STORE_PATH=/root/.pnpm-store

RUN apt-get update && \
    apt-get install -y --no-install-recommends curl bash aria2 ca-certificates && \
    rm -rf /var/lib/apt/lists/*

RUN echo 'DOWNLOAD_ATTEMPTS=3' > /etc/apt-fast.conf && \
    echo 'MAX_CONCURRENT=4' >> /etc/apt-fast.conf

RUN curl -sL https://raw.githubusercontent.com/ilikenwf/apt-fast/master/apt-fast -o /usr/local/bin/apt-fast && \
    chmod +x /usr/local/bin/apt-fast

RUN --mount=type=cache,target=/var/lib/apt/lists \
    bash -c "/usr/local/bin/apt-fast update && \
             /usr/local/bin/apt-fast install -y --no-install-recommends \
             git python3 make g++ pkg-config libpixman-1-dev libcairo2-dev \
             libpango1.0-dev libjpeg-dev libgif-dev librsvg2-dev libopus-dev libopus0" && \
    apt-get clean && rm -rf /var/lib/apt/lists/*

RUN ln -s /usr/bin/python3 /usr/bin/python

RUN npm install -g pnpm@9.13.0

WORKDIR /app

COPY package.json pnpm-workspace.yaml .npmrc ./
COPY turbo.json tsconfig.json ./

RUN --mount=type=cache,target=/root/.pnpm-store,sharing=locked \
    pnpm install --no-frozen-lockfile --force

COPY agent ./agent
COPY packages ./packages

# Development stage
FROM --platform=linux/amd64 node:23.1.0-slim AS dev

RUN apt-get update && \
    apt-get install -y --no-install-recommends git python3 && \
    npm install -g pnpm@9.13.0 nodemon && \
    apt-get clean && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Copy all configuration files
COPY --from=builder /app/package.json ./
COPY --from=builder /app/pnpm-workspace.yaml ./
COPY --from=builder /app/.npmrc ./
COPY --from=builder /app/turbo.json ./
COPY --from=builder /app/tsconfig.json ./

# Copy node_modules for faster development
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/agent ./agent
COPY --from=builder /app/packages ./packages

# Create development startup script with force flag
RUN echo '#!/bin/sh\nset -e\npnpm install --no-frozen-lockfile --force\nCHOKIDAR_USEPOLLING=true nodemon --watch "packages/*/src/**/*" --watch "agent/src/**/*" --ignore "packages/*/dist/**" --ignore "**/node_modules/**" -e ts,json --exec "pnpm run dev"' > /usr/local/bin/dev.sh && \
    chmod +x /usr/local/bin/dev.sh

CMD ["/usr/local/bin/dev.sh"]

# Production stage
FROM --platform=linux/amd64 node:23.1.0-slim AS prod

RUN apt-get update && \
    apt-get install -y --no-install-recommends \
    git python3 make g++ pkg-config && \
    npm install -g pnpm@9.13.0 tsup && \
    apt-get clean && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY --from=builder /app/package.json ./
COPY --from=builder /app/pnpm-workspace.yaml ./
COPY --from=builder /app/.npmrc ./
COPY --from=builder /app/turbo.json ./
COPY --from=builder /app/tsconfig.json ./
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/agent ./agent
COPY --from=builder /app/packages ./packages

# Install dependencies and build
RUN pnpm install --no-frozen-lockfile --force && \
    pnpm build-docker && \
    pnpm prune --prod

CMD ["pnpm", "start"]
