# Agent API

A Go-based API service with hot-reloading development support and production-ready builds.

## Prerequisites

- Docker
- Docker Compose
- BuildKit enabled (for efficient builds)

## Development

### Quick Start

1. Change to the agent-api directory:

   ```bash
   cd agent-api
   ```

2. Build and start the development environment:

   ```bash
   # Clean up any existing containers and volumes
   docker compose down -v

   # Build services for development (default)
   DOCKER_BUILDKIT=1 docker compose build --parallel

   # Start the development environment
   docker compose up
   ```

   docker compose -f compose.dev.yaml down -v

   Alternatively, you can use the compose.dev.yaml file:

   ```bash
   # Build and start using the dev compose file
   docker-compose -f compose.dev.yaml build && docker-compose -f compose.dev.yaml up
   ```

The development environment includes:

- Hot reloading (automatically rebuilds when Go files change)
- Build error reporting
- Volume mounts for local development
- Development tools and debugging support

## Production

### Building for Production

1. Clean up and build for production:

   ```bash
   # Clean up any existing containers and volumes
   docker compose down -v

   # Build all services for production
   BUILD_TARGET=prod DOCKER_BUILDKIT=1 docker compose build --parallel
   ```

2. Run in production mode:
   ```bash
   docker compose up
   ```

### Production Features

- Uses distroless container for minimal attack surface
- Optimized binary size with stripped symbols
- No development tools included in production image
- Proper production startup commands

## Environment Differences

### Development Build (`BUILD_TARGET=dev` or not set)

- Includes hot reloading for both Go and Node.js services
- Mounts local volumes for live code updates
- Includes development tools and debugging support
- Uses development-specific startup scripts

### Production Build (`BUILD_TARGET=prod`)

- Optimized container sizes
- No development tools or source code
- Production-ready startup commands
- Better security with minimal attack surface

## Environment Variables

Environment variables are loaded from `.env` file. Ensure this file exists and contains the required configuration:

- `FIREBASE_ADMIN_PROJECT_ID`
- `FIREBASE_ADMIN_CLIENT_EMAIL`
- `FIREBASE_ADMIN_PRIVATE_KEY`
- `CLIENT_CERT_URL`

## Architecture

The service is built using multi-stage Dockerfiles:

1. `builder`: Compiles the applications
2. `dev`: Development environment with hot reloading
3. `prod`: Production-ready minimal image

## Troubleshooting

### Common Issues

1. **BuildKit not enabled**

   ```bash
   # Enable BuildKit for the current shell
   export DOCKER_BUILDKIT=1
   ```

2. **Build Errors**

   - In development mode, build errors will be displayed in the console
   - Fix the reported errors and the service will automatically rebuild

3. **Hot Reload Not Working**

   - Ensure you're running in development mode (default when using `docker compose up`)
   - Check if file changes are being detected (you should see rebuild messages)
   - Verify that the volumes are properly mounted

4. **Production Build Issues**
   - Ensure all required dependencies are in package.json
   - Check that build scripts are properly defined
   - Verify that no development-only commands are being used

### Getting Help

For additional help or to report issues, please contact the development team.

## Deployment

### Publishing to Docker Hub

1. Build the production image with a tag:

   ```bash
   TAG=v1.0.0 DOCKER_BUILDKIT=1 BUILD_TARGET=prod docker compose build manager
   ```

2. Push to Docker Hub:
   ```bash
   docker push magacek/squib:v1.0.0
   ```

For latest version:

```bash
DOCKER_BUILDKIT=1 BUILD_TARGET=prod docker compose build manager
docker push magacek/squib:latest
```

### Setting Up SSH Keys for Linode

1. Generate a new SSH key pair:

   ```bash
   ssh-keygen -t rsa -b 4096 -C "your_email@example.com"
   ```

2. Display your public key:

   ```bash
   cat ~/.ssh/id_rsa.pub
   ```

3. Add the key to Linode:

   - In Linode dashboard, click "Add An SSH Key"
   - Enter a descriptive label
   - Paste your public key
   - Ensure the key follows format: `ssh-rsa [key-string] your_username@hostname`
   - Click "Add Key"

4. Connect to your Linode instance:
   ```bash
   ssh root@your-linode-ip -i ~/.ssh/id_rsa
   ```
