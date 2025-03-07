FROM --platform=linux/amd64 node:23.3.0-slim AS base

ENV DEBIAN_FRONTEND=noninteractive

RUN groupadd -r elizauser && useradd -r -g elizauser -m -d /home/elizauser elizauser && \
    apt-get update && \
    apt-get install -y --no-install-recommends \
    git python3 make g++ pkg-config && \
    npm install -g pnpm@10.1.0 tsup typescript && \
    apt-get clean && rm -rf /var/lib/apt/lists/*

FROM base AS builder

RUN apt-get update && \
    apt-get install -y --no-install-recommends \
    curl bash aria2 ca-certificates \
    libpixman-1-dev libcairo2-dev \
    libpango1.0-dev libjpeg-dev libgif-dev librsvg2-dev libopus-dev libopus0 && \
    apt-get clean && rm -rf /var/lib/apt/lists/* && \
    ln -s /usr/bin/python3 /usr/bin/python

WORKDIR /app
RUN chown elizauser:elizauser /app
USER elizauser

COPY --chown=elizauser:elizauser package.json pnpm-workspace.yaml .npmrc ./
COPY --chown=elizauser:elizauser turbo.json tsconfig.json ./

RUN pnpm install --no-frozen-lockfile --force

COPY --chown=elizauser:elizauser agent ./agent
COPY --chown=elizauser:elizauser packages ./packages

RUN pnpm build-docker || (echo "Build failed, checking package.json files:" && \
    find . -name "package.json" -exec cat {} \; && \
    echo "Attempting to install any missing dependencies..." && \
    pnpm install --no-frozen-lockfile --force && \
    pnpm build-docker)

# Development stage
FROM base AS dev

WORKDIR /app
RUN chown elizauser:elizauser /app
USER elizauser

COPY --from=builder --chown=elizauser:elizauser /app /app

CMD ["pnpm", "start"]

# Production stage
FROM base AS prod

WORKDIR /app
RUN chown elizauser:elizauser /app
USER elizauser

COPY --from=builder --chown=elizauser:elizauser /app /app

RUN pnpm prune --prod

CMD ["pnpm", "start"]
