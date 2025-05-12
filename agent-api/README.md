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
   # Build all services for development using the build script
   ./build.sh --dev

   # Start the development environment
   docker compose -f compose.dev.yaml up
   ```

   Or to build and start in one command:

   ```bash
   ./build.sh --dev && docker compose -f compose.dev.yaml up
   ```

3. For a clean development build:

   ```bash
   # Clean up any existing containers and volumes before building
   ./build.sh --dev --clean

   # Or for a complete reset (removes volumes, prunes system)
   ./build.sh --dev --full-clean
   ```

The development environment includes:

- Hot reloading (automatically rebuilds when Go files change)
- Build error reporting
- Volume mounts for local development
- Development tools and debugging support

## Production

### Building for Production

1. Build for production using the build script:

   ```bash
   # Build all services for production (uses compose.yaml)
   ./build.sh

   # For a clean production build
   ./build.sh --clean

   # For a complete reset and production build
   ./build.sh --full-clean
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

## Build Script Options

The `build.sh` script supports several options:

```bash
./build.sh [options]
```

Options:

- `--dev, -d` Build using the development configuration (compose.dev.yaml)
- `--clean, -c` Perform a clean build by removing existing images and cache
- `--eliza-only, -e` Build only the Eliza service for troubleshooting
- `--no-cache, -n` Build without using Docker cache
- `--full-clean, -f` Nuclear option: Stop everything, remove volumes, prune system, and rebuild
- `--help, -h` Show help message

## Environment Differences

### Development Build (`--dev` flag or using compose.dev.yaml)

- Uses staging-specific Docker images with "staging-" prefix: `magacek/staging-squib`, etc.
- Includes hot reloading for both Go and Node.js services
- Mounts local volumes for live code updates
- Includes development tools and debugging support
- Uses development-specific startup scripts

### Production Build (default, using compose.yaml)

- Uses production Docker images: `magacek/squib`, etc.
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

   - Ensure you're running in development mode (using `./build.sh --dev`)
   - Check if file changes are being detected (you should see rebuild messages)
   - Verify that the volumes are properly mounted

4. **"Target stage could not be found" Error**

   - Some services like Vector don't have a "dev" target in their Dockerfile
   - This is expected behavior and won't affect functionality
   - The compose.dev.yaml has been configured to handle these services correctly

5. **Redis Persistence Issues**

   - Redis is configured to use AOF (Append-Only File) persistence in both environments
   - The volume name `redis_data_squib` ensures data persists between restarts
   - If Redis data isn't persisting, check that the command includes `--appendonly yes --appendfilename "appendonly.aof" --dir /data`
   - Both development and production environments should use the same Redis persistence configuration

6. **Production Build Issues**
   - Ensure all required dependencies are in package.json
   - Check that build scripts are properly defined
   - Verify that no development-only commands are being used

### Getting Help

For additional help or to report issues, please contact the development team.

## Deployment

### Publishing to Docker Hub

1. Build the production image with a tag:

   ```bash
   TAG=v1.0.0 ./build.sh
   ```

2. Push to Docker Hub:
   ```bash
   docker push magacek/squib:v1.0.0
   ```

For latest version:

```bash
./build.sh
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
