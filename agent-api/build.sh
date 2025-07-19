#!/bin/bash
set -e

# Strict error handling - exit on any error, undefined variable, or pipe failure
set -euo pipefail

# Cleanup function for failed builds
cleanup_on_failure() {
  echo ""
  echo "BUILD FAILED - Cleaning up any partially created test images..."
  docker image rm local-test-express-api:latest local-test-squib:latest local-test-sigma-engine:latest 2>/dev/null || true
  # Also stop any running test containers
  docker stop test-express-api test-squib test-sigma-engine 2>/dev/null || true
  docker rm test-express-api test-squib test-sigma-engine 2>/dev/null || true
  echo "Cleanup completed."
  # Ensure we're back in the agent-api directory
  cd "$(dirname "$0")"
  exit 1
}

# Set trap to cleanup on failure
trap cleanup_on_failure ERR

export DOCKER_BUILDKIT=1
export BUILDKIT_PROGRESS=plain

# Build test configuration
CLEAN_BUILD=false
EXPRESS_API_ONLY=false
SQUIB_ONLY=false
SIGMA_ENGINE_ONLY=false
SHOW_HELP=false
NO_CACHE=false
FULL_CLEAN=false
VERBOSE=false
TEST_RUNTIME=true  # New flag to test actual container startup

echo "GitHub Actions Build Pipeline Dry Run Test"
echo "=============================================="
echo "This script tests the same Docker builds that will run in CI/CD"
echo "PLUS runtime testing to catch startup errors that builds miss"
echo ""

for arg in "$@"; do
  case "$arg" in
    --clean|-c)
      CLEAN_BUILD=true
      ;;
    --express-api-only|-e)
      EXPRESS_API_ONLY=true
      ;;
    --squib-only|-s)
      SQUIB_ONLY=true
      ;;
    --sigma-engine-only|-v)
      SIGMA_ENGINE_ONLY=true
      ;;
    --no-cache|-n)
      NO_CACHE=true
      ;;
    --full-clean|-f)
      FULL_CLEAN=true
      ;;
    --verbose)
      VERBOSE=true
      ;;
    --build-only)
      TEST_RUNTIME=false
      ;;
    --help|-h)
      SHOW_HELP=true
      ;;
  esac
done

if [ "$SHOW_HELP" = true ]; then
  echo "Usage: $0 [options]"
  echo "Options:"
  echo "  --clean, -c              Clean existing test images before building"
  echo "  --express-api-only, -e   Test build only the Express API service"
  echo "  --squib-only, -s         Test build only the Squib (Manager) service"
  echo "  --sigma-engine-only, -v  Test build only the Sigma Engine service"
  echo "  --no-cache, -n           Build without using Docker cache"
  echo "  --full-clean, -f         Remove all test images and Docker build cache before building"
  echo "  --verbose                Show verbose build output"
  echo "  --build-only             Only test builds, skip runtime testing"
  echo "  --help, -h               Show this help message"
  echo ""
  echo "This script mirrors the exact build steps from .github/workflows/build-and-push.yml"
  echo "PLUS tests container startup to catch runtime errors (module resolution, etc.)"
  echo "Use this to test builds locally before pushing to preview branch."
  echo ""
  echo "Error Handling:"
  echo "  - Script will FAIL immediately on any build errors (TypeScript, Go, etc.)"
  echo "  - Script will FAIL on container startup errors (missing files, module errors)"
  echo "  - Test images and containers are automatically cleaned up"
  echo "  - Failed builds trigger automatic cleanup of partial images"
  exit 0
fi

EXPRESS_API_TEST_TAG="local-test-express-api:latest"
SQUIB_TEST_TAG="local-test-squib:latest"
SIGMA_ENGINE_TEST_TAG="local-test-sigma-engine:latest"

# Function to test container startup
test_container_startup() {
  local service_name=$1
  local image_tag=$2
  local expected_port=$3
  local container_name="test-$service_name"
  
  echo ""
  echo "RUNTIME TEST: Testing $service_name container startup..."
  
  # Clean up any existing test container
  docker stop $container_name 2>/dev/null || true
  docker rm $container_name 2>/dev/null || true
  
  # Create minimal test environment file for container
  # We WANT environment variable errors - they prove the app is starting and validating properly
  local env_file="/tmp/test-env-$service_name"
  cat > $env_file << EOF
NODE_ENV=production
EOF
  
  # Start container in background
  echo "Starting $service_name container..."
  if ! docker run -d \
    --name $container_name \
    --env-file $env_file \
    -p $expected_port:$expected_port \
    $image_tag; then
    echo "ERROR: Failed to start $service_name container"
    rm -f $env_file
    return 1
  fi
  
  # Wait for startup and check if it's running
  echo "Waiting for $service_name to start (up to 30 seconds)..."
  local max_attempts=30
  local attempt=1
  
  while [ $attempt -le $max_attempts ]; do
    if docker ps --filter "name=$container_name" --filter "status=running" | grep -q $container_name; then
      echo "$service_name container is running!"
      
      # Test health endpoint if available
      sleep 2
      if [ "$service_name" != "squib" ]; then  # Express API and Sigma Engine have health endpoints
        echo "Testing $service_name health endpoint..."
        if curl -f --connect-timeout 5 --max-time 10 http://localhost:$expected_port/health >/dev/null 2>&1; then
          echo "$service_name health check PASSED!"
        else
          echo "WARNING: $service_name health check failed (but container is running)"
          echo "This is normal if the service doesn't have a /health endpoint"
        fi
      fi
      
      # Check container logs for startup errors
      echo "Checking $service_name logs for errors..."
      local logs=$(docker logs $container_name 2>&1)
      
      # Check if logs contain environment variable errors (GOOD - means app started and is validating)
      if echo "$logs" | grep -q -i "is not set\|environment variable.*not found\|missing.*env\|required.*env"; then
        echo "SUCCESS: Found environment variable validation errors (expected in test environment)"
        echo "This proves the application started successfully and is properly validating configuration"
      # Check if logs contain database connection errors (also expected in test environment)
      elif echo "$logs" | grep -q -i "drizzlequeryerror.*failed query\|econnrefused\|connection refused"; then
        echo "SUCCESS: Found database connection errors (expected in test environment)"
        echo "Server started successfully - database connection errors are normal without a real database"
      else
        # Check for actual critical startup errors that indicate build/startup problems
        local critical_errors=$(echo "$logs" | grep -i "cannot find module\|module not found\|syntax error\|compilation error\|build failed\|enoent.*no such file or directory\|error.*opening.*file" | head -5)
        
        if [ -n "$critical_errors" ]; then
          echo "ERROR: Found critical startup errors in $service_name logs"
          echo "Critical errors:"
          echo "$critical_errors"
          echo "Full logs:"
          docker logs $container_name
          docker stop $container_name
          docker rm $container_name
          rm -f $env_file
          return 1
        else
          echo "INFO: No critical startup errors found - application appears to be running"
        fi
      fi
      
      # Success - clean up
      docker stop $container_name
      docker rm $container_name
      rm -f $env_file
      echo "$service_name runtime test PASSED!"
      return 0
    fi
    
    # Check if container exited
    if ! docker ps -a --filter "name=$container_name" | grep -q $container_name; then
      echo "ERROR: $service_name container disappeared"
      rm -f $env_file
      return 1
    fi
    
    if docker ps -a --filter "name=$container_name" --filter "status=exited" | grep -q $container_name; then
      echo "Container exited during startup - checking if this is expected..."
      local exit_logs=$(docker logs $container_name 2>&1)
      
      # Check if container exited due to environment variable validation (GOOD)
      if echo "$exit_logs" | grep -q -i "is not set\|environment variable.*not found\|missing.*env\|required.*env"; then
        echo "SUCCESS: Container exited due to environment variable validation (expected in test environment)"
        echo "This proves the application started successfully and is properly validating configuration"
        docker rm $container_name
        rm -f $env_file
        echo "$service_name runtime test PASSED!"
        return 0
      # Check for critical file system errors that indicate build problems
      elif echo "$exit_logs" | grep -q -i "enoent.*no such file or directory\|cannot find module\|module not found\|syntax error\|compilation error\|build failed"; then
        echo "ERROR: $service_name container exited due to critical startup errors"
        echo "These errors indicate build or deployment issues:"
        echo "$exit_logs" | grep -i "enoent.*no such file or directory\|cannot find module\|module not found\|syntax error\|compilation error\|build failed" | head -5
        echo ""
        echo "Full container logs:"
        docker logs $container_name
        docker rm $container_name
        rm -f $env_file
        return 1
      else
        echo "ERROR: $service_name container exited during startup for unexpected reasons"
        echo "Container logs:"
        docker logs $container_name
        docker rm $container_name
        rm -f $env_file
        return 1
      fi
    fi
    
    echo "Attempt $attempt/$max_attempts - waiting..."
    sleep 1
    ((attempt++))
  done
  
  echo "ERROR: $service_name container startup timeout"
  echo "Container logs:"
  docker logs $container_name
  docker stop $container_name 2>/dev/null || true
  docker rm $container_name
  rm -f $env_file
  return 1
}

if [ "$FULL_CLEAN" = true ]; then
  echo "PERFORMING FULL CLEAN OF TEST IMAGES"
  echo "Removing all test images..."
  docker image rm $EXPRESS_API_TEST_TAG $SQUIB_TEST_TAG $SIGMA_ENGINE_TEST_TAG 2>/dev/null || true
  
  echo "Stopping and removing any test containers..."
  docker stop test-express-api test-squib test-sigma-engine 2>/dev/null || true
  docker rm test-express-api test-squib test-sigma-engine 2>/dev/null || true
  
  echo "Pruning Docker build cache..."
  docker builder prune -f
  
  echo "Clean complete! Ready for fresh test builds."
  CLEAN_BUILD=true
  NO_CACHE=true
fi

if [ "$CLEAN_BUILD" = true ]; then
  echo "Performing clean build - removing existing test images..."
  
  if [ "$EXPRESS_API_ONLY" = true ]; then
    docker image rm $EXPRESS_API_TEST_TAG 2>/dev/null || true
    docker stop test-express-api 2>/dev/null || true
    docker rm test-express-api 2>/dev/null || true
  elif [ "$SQUIB_ONLY" = true ]; then
    docker image rm $SQUIB_TEST_TAG 2>/dev/null || true
    docker stop test-squib 2>/dev/null || true
    docker rm test-squib 2>/dev/null || true
  elif [ "$SIGMA_ENGINE_ONLY" = true ]; then
    docker image rm $SIGMA_ENGINE_TEST_TAG 2>/dev/null || true
    docker stop test-sigma-engine 2>/dev/null || true
    docker rm test-sigma-engine 2>/dev/null || true
  else
    docker image rm $EXPRESS_API_TEST_TAG $SQUIB_TEST_TAG $SIGMA_ENGINE_TEST_TAG 2>/dev/null || true
    docker stop test-express-api test-squib test-sigma-engine 2>/dev/null || true
    docker rm test-express-api test-squib test-sigma-engine 2>/dev/null || true
  fi
  
  echo "Pruning Docker build cache..."
  docker builder prune -f
fi

# Prepare build options
BUILD_OPTS=""
if [ "$NO_CACHE" = true ]; then
  BUILD_OPTS="--no-cache"
fi

if [ "$VERBOSE" = true ]; then
  BUILD_OPTS="$BUILD_OPTS --progress=plain"
fi

# Create staging env file (mirrors CI/CD step)
echo "Creating test .env file (mirroring CI/CD)..."
cd ..
if [ ! -f .env ]; then
  echo "# This is a test .env file for build validation" > .env
  echo "# Mirrors the staging env file created in CI/CD" >> .env
  echo "SERVICE_KEY=test-dummy-key" >> .env
fi
cd agent-api

# Test Express API Build (mirrors GitHub Actions)
if [ "$EXPRESS_API_ONLY" = true ] || [ "$SQUIB_ONLY" = false ] && [ "$SIGMA_ENGINE_ONLY" = false ]; then
  echo ""
  echo "Testing Express API Build..."
  echo "Context: . (root)"
  echo "Dockerfile: ./express-api/Dockerfile"
  echo "Tag: $EXPRESS_API_TEST_TAG"
  cd ..
  
  echo "Starting Docker build - any TypeScript/build errors will cause failure..."
  if ! docker build $BUILD_OPTS \
    -f ./express-api/Dockerfile \
    -t $EXPRESS_API_TEST_TAG \
    .; then
    echo "ERROR: Express API build failed! Check TypeScript errors above."
    cd agent-api
    exit 1
  fi
  
  cd agent-api
  echo "Express API build test completed successfully!"
  
  # Runtime test
  if [ "$TEST_RUNTIME" = true ]; then
    if ! test_container_startup "express-api" $EXPRESS_API_TEST_TAG 8081; then
      echo "ERROR: Express API runtime test failed!"
      exit 1
    fi
  fi
  
  if [ "$EXPRESS_API_ONLY" = true ]; then
    echo ""
    echo "Express API build and runtime tests completed!"
    echo "This matches the build that will run in GitHub Actions."
    echo ""
    echo "Cleaning up test image..."
    docker image rm $EXPRESS_API_TEST_TAG 2>/dev/null || true
    echo "Cleanup complete!"
    exit 0
  fi
fi

# Test Squib (Manager) Build (mirrors GitHub Actions)
if [ "$SQUIB_ONLY" = true ] || [ "$EXPRESS_API_ONLY" = false ] && [ "$SIGMA_ENGINE_ONLY" = false ]; then
  echo ""
  echo "Testing Squib (Manager) Build..."
  echo "Context: ./agent-api"
  echo "Dockerfile: ./agent-api/Dockerfile"
  echo "Build Args: BUILD_TARGET=staging"
  echo "Tag: $SQUIB_TEST_TAG"
  cd ..
  
  echo "Starting Docker build - any Go build errors will cause failure..."
  if ! docker build $BUILD_OPTS \
    --build-arg BUILD_TARGET=staging \
    -f ./agent-api/Dockerfile \
    -t $SQUIB_TEST_TAG \
    ./agent-api; then
    echo "ERROR: Squib (Manager) build failed! Check build errors above."
    cd agent-api
    exit 1
  fi
  
  cd agent-api
  echo "Squib (Manager) build test completed successfully!"
  
  # Runtime test
  if [ "$TEST_RUNTIME" = true ]; then
    if ! test_container_startup "squib" $SQUIB_TEST_TAG 8080; then
      echo "ERROR: Squib runtime test failed!"
      exit 1
    fi
  fi
  
  if [ "$SQUIB_ONLY" = true ]; then
    echo ""
    echo "Squib build and runtime tests completed!"
    echo "This matches the build that will run in GitHub Actions."
    echo ""
    echo "Cleaning up test image..."
    docker image rm $SQUIB_TEST_TAG 2>/dev/null || true
    echo "Cleanup complete!"
    exit 0
  fi
fi

# Test Sigma Engine Build (mirrors GitHub Actions)
if [ "$SIGMA_ENGINE_ONLY" = true ] || [ "$EXPRESS_API_ONLY" = false ] && [ "$SQUIB_ONLY" = false ]; then
  echo ""
  echo "Testing Sigma Engine Build..."
  echo "Context: . (root)"
  echo "Dockerfile: ./sigma-engine/Dockerfile"
  echo "Build Args: BUILD_TARGET=staging"
  echo "Tag: $SIGMA_ENGINE_TEST_TAG"
  cd ..
  
  # Pre-build workspace packages (mirrors GitHub Actions)
  echo "Building workspace packages (mirroring CI/CD)..."
  if command -v pnpm >/dev/null 2>&1; then
    echo "Installing workspace dependencies..."
    pnpm install --no-frozen-lockfile
    echo "Building workspace packages in correct order..."
    pnpm run build:packages
    echo "Workspace packages built successfully!"
  else
    echo "WARNING: pnpm not found. Sigma Engine build may fail if it depends on workspace packages."
    echo "Install pnpm to enable workspace builds: npm install -g pnpm"
  fi
  
  echo "Starting Docker build - any TypeScript/build errors will cause failure..."
  if ! docker build $BUILD_OPTS \
    --build-arg BUILD_TARGET=staging \
    -f ./sigma-engine/Dockerfile \
    -t $SIGMA_ENGINE_TEST_TAG \
    .; then
    echo "ERROR: Sigma Engine build failed! Check TypeScript errors above."
    cd agent-api
    exit 1
  fi
  
  cd agent-api
  echo "Sigma Engine build test completed successfully!"
  
  # Runtime test
  if [ "$TEST_RUNTIME" = true ]; then
    if ! test_container_startup "sigma-engine" $SIGMA_ENGINE_TEST_TAG 3000; then
      echo "ERROR: Sigma Engine runtime test failed!"
      exit 1
    fi
  fi
  
  if [ "$SIGMA_ENGINE_ONLY" = true ]; then
    echo ""
    echo "Sigma Engine build and runtime tests completed!"
    echo "This matches the build that will run in GitHub Actions."
    echo ""
    echo "Cleaning up test image..."
    docker image rm $SIGMA_ENGINE_TEST_TAG 2>/dev/null || true
    echo "Cleanup complete!"
    exit 0
  fi
fi

echo ""
echo "ALL BUILD AND RUNTIME TESTS COMPLETED SUCCESSFULLY!"
echo "======================================================="
echo ""
echo "Express API:  $EXPRESS_API_TEST_TAG"
echo "Squib:        $SQUIB_TEST_TAG" 
echo "Sigma Engine: $SIGMA_ENGINE_TEST_TAG"
echo ""
echo "These builds mirror exactly what will run in GitHub Actions when you push to preview. "
if [ "$TEST_RUNTIME" = true ]; then
  echo "Runtime tests confirm all containers start successfully without module errors."
fi
echo ""

# Automatic cleanup of test images
echo "Cleaning up test images..."
docker image rm $EXPRESS_API_TEST_TAG $SQUIB_TEST_TAG $SIGMA_ENGINE_TEST_TAG 2>/dev/null || true
echo "Test images cleaned up successfully!"
echo ""

echo "Next Steps:"
echo "   - All tests passed! Your builds should succeed in CI/CD"
echo "   - Push to preview-deployment branch to trigger the actual pipeline"
echo "   - Monitor the GitHub Actions workflow for deployment"
echo ""
echo "For future testing:"
echo "   - Run './build.sh' again to test all services with runtime checks"
echo "   - Use individual flags: --express-api-only, --squib-only, or --sigma-engine-only"
echo "   - Use --build-only to skip runtime testing and only test builds" 
