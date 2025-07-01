FROM node:23.3.0-slim AS builder

WORKDIR /app

RUN apt-get update && \
    apt-get install -y --no-install-recommends \
    build-essential \
    curl \
    g++ \
    git \
    make \
    python3 \
    unzip \
    jq && \
    apt-get clean && \
    rm -rf /var/lib/apt/lists/*

RUN npm install -g bun@1.2.5 turbo@2.3.3

RUN ln -s /usr/bin/python3 /usr/bin/python

# Set environment variable for Docker builds
ENV DOCKER_BUILD=true

# Copy the shared packages/db directory first
COPY packages/db ./packages/db

# Build the shared db package
WORKDIR /app/packages/db
RUN bun install
RUN bun run build

# Save the built db package to a temporary location
WORKDIR /app
RUN cp -r ./packages/db ./built-db

# Copy eliza-v2 files (this will overwrite ./packages)
COPY eliza-v2/package.json eliza-v2/turbo.json eliza-v2/tsconfig.json eliza-v2/lerna.json eliza-v2/renovate.json eliza-v2/.npmrc ./
COPY eliza-v2/scripts ./scripts
COPY eliza-v2/packages ./packages

# Clean up any problematic node_modules directories
RUN find ./packages -name "node_modules" -type d -exec rm -rf {} + 2>/dev/null || true

# Fix the file paths in package.json files to point to the correct location
RUN find ./packages -name "package.json" -exec sed -i 's|"@squib/db": "file:../../../packages/db"|"@squib/db": "file:../db"|g' {} \;

# Also fix the main package.json if it has the wrong path
RUN sed -i 's|"@squib/db": "file:../packages/db"|"@squib/db": "file:./packages/db"|g' ./package.json

# Remove the eliza-v2's packages/db and restore our built one
RUN rm -rf ./packages/db
RUN cp -r ./built-db ./packages/db

RUN rm -f bun.lock
RUN bun pm cache rm || true
RUN bun install

# Build eliza-v2
RUN bun run build

FROM node:23.3.0-slim

WORKDIR /app

RUN apt-get update && \
    apt-get install -y --no-install-recommends \
    curl \
    git \
    python3 \
    unzip && \
    apt-get clean && \
    rm -rf /var/lib/apt/lists/*

RUN npm install -g bun@1.2.5 turbo@2.3.3

# Copy built artifacts from builder stage
COPY --from=builder /app/package.json ./
COPY --from=builder /app/turbo.json ./
COPY --from=builder /app/tsconfig.json ./
COPY --from=builder /app/lerna.json ./
COPY --from=builder /app/renovate.json ./
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/packages ./packages
COPY --from=builder /app/scripts ./scripts

ENV NODE_ENV=production

EXPOSE 3000

CMD ["bun", "run", "start"]