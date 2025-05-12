# Use Node.js LTS as the base image
FROM node:20-alpine AS base

# Set working directory
WORKDIR /app

# Install pnpm globally
RUN npm install -g pnpm

# Copy workspace configuration
COPY pnpm-workspace.yaml ./
COPY package.json ./
COPY pnpm-lock.yaml* ./

# Copy package.json files from all workspace packages
COPY packages/db/package.json ./packages/db/
COPY express-api/package.json ./express-api/

# Install all dependencies at the workspace level
RUN pnpm install --frozen-lockfile

# Development stage
FROM base AS dev

# Copy source code for packages/db but exclude node_modules
COPY --chown=node:node packages/db/src ./packages/db/src
COPY --chown=node:node packages/db/tsconfig.json ./packages/db/
COPY --chown=node:node packages/db/drizzle.config.ts ./packages/db/
COPY --chown=node:node packages/db/package.json ./packages/db/

# Copy express-api source code except node_modules
COPY --chown=node:node express-api/src ./express-api/src
COPY --chown=node:node express-api/tsconfig.json ./express-api/
COPY --chown=node:node express-api/package.json ./express-api/
# Add any other necessary files but exclude node_modules

# Install TypeScript globally to ensure it's available
RUN npm install -g typescript

# Build the db package first
WORKDIR /app/packages/db
# Use the global TypeScript installation
RUN pnpm install
RUN npx tsc

# Set working directory to express-api for running the app
WORKDIR /app/express-api

# Command to run the development server
CMD ["pnpm", "dev"]

# Production build stage
FROM base AS build

# Install TypeScript globally to ensure it's available
RUN npm install -g typescript

# Copy source code for packages/db but exclude node_modules
COPY --chown=node:node packages/db/src ./packages/db/src
COPY --chown=node:node packages/db/tsconfig.json ./packages/db/
COPY --chown=node:node packages/db/drizzle.config.ts ./packages/db/
COPY --chown=node:node packages/db/package.json ./packages/db/

# Copy express-api source code except node_modules
COPY --chown=node:node express-api/src ./express-api/src
COPY --chown=node:node express-api/tsconfig.json ./express-api/
COPY --chown=node:node express-api/package.json ./express-api/
# Add any other necessary files but exclude node_modules

# Build the db package first
WORKDIR /app/packages/db
RUN npx tsc

# Build the express-api
WORKDIR /app/express-api
RUN npx tsc

# Production stage
FROM node:20-alpine AS production

WORKDIR /app

# Install pnpm globally
RUN npm install -g pnpm

# Copy workspace configuration
COPY pnpm-workspace.yaml ./
COPY package.json ./

# Copy package.json files from workspace packages
COPY packages/db/package.json ./packages/db/
COPY express-api/package.json ./express-api/

# Copy lock file if it exists
COPY pnpm-lock.yaml* ./

# Copy built files
COPY --from=build /app/packages/db/dist ./packages/db/dist
COPY --from=build /app/express-api/dist ./express-api/dist

# Install production dependencies only
RUN pnpm install --prod --frozen-lockfile

# Set working directory to express-api for running the app
WORKDIR /app/express-api

# Expose the port the app runs on
EXPOSE 8081

# Command to run the application
CMD ["node", "dist/index.js"]

# Default target stage
FROM dev
