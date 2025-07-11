#!/bin/bash
set -e

# Strict error handling - exit on any error, undefined variable, or pipe failure
set -euo pipefail

# Cleanup function for failed builds
cleanup_on_failure() {
  echo ""
  echo "BUILD FAILED - Cleaning up any partially created test images..."
  docker image rm local-test-express-api:latest local-test-squib:latest local-test-sigma-engine:latest 2>/dev/null || true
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

echo "GitHub Actions Build Pipeline Dry Run Test"
echo "=============================================="
echo "This script tests the same Docker builds that will run in CI/CD"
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
  echo "  --help, -h               Show this help message"
  echo ""
  echo "This script mirrors the exact build steps from .github/workflows/build-and-push.yml"
  echo "Use this to test builds locally before pushing to preview branch."
  echo ""
  echo "Error Handling:"
  echo "  - Script will FAIL immediately on any build errors (TypeScript, Go, etc.)"
  echo "  - Test images are automatically cleaned up after successful builds"
  echo "  - Failed builds trigger automatic cleanup of partial images"
  exit 0
fi

# Test image tags (using local- prefix to avoid conflicts)
EXPRESS_API_TEST_TAG="local-test-express-api:latest"
SQUIB_TEST_TAG="local-test-squib:latest"
SIGMA_ENGINE_TEST_TAG="local-test-sigma-engine:latest"

if [ "$FULL_CLEAN" = true ]; then
  echo "PERFORMING FULL CLEAN OF TEST IMAGES"
  echo "Removing all test images..."
  docker image rm $EXPRESS_API_TEST_TAG $SQUIB_TEST_TAG $SIGMA_ENGINE_TEST_TAG 2>/dev/null || true
  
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
  elif [ "$SQUIB_ONLY" = true ]; then
    docker image rm $SQUIB_TEST_TAG 2>/dev/null || true
  elif [ "$SIGMA_ENGINE_ONLY" = true ]; then
    docker image rm $SIGMA_ENGINE_TEST_TAG 2>/dev/null || true
  else
    docker image rm $EXPRESS_API_TEST_TAG $SQUIB_TEST_TAG $SIGMA_ENGINE_TEST_TAG 2>/dev/null || true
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
  
  if [ "$EXPRESS_API_ONLY" = true ]; then
    echo ""
    echo "Express API build test completed!"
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
  
  if [ "$SQUIB_ONLY" = true ]; then
    echo ""
    echo "Squib build test completed!"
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
  
  if [ "$SIGMA_ENGINE_ONLY" = true ]; then
    echo ""
    echo "Sigma Engine build test completed!"
    echo "This matches the build that will run in GitHub Actions."
    echo ""
    echo "Cleaning up test image..."
    docker image rm $SIGMA_ENGINE_TEST_TAG 2>/dev/null || true
    echo "Cleanup complete!"
    exit 0
  fi
fi

echo ""
echo "ALL BUILD TESTS COMPLETED SUCCESSFULLY!"
echo "=========================================="
echo ""
echo "Express API:  $EXPRESS_API_TEST_TAG"
echo "Squib:        $SQUIB_TEST_TAG" 
echo "Sigma Engine: $SIGMA_ENGINE_TEST_TAG"
echo ""
echo "These builds mirror exactly what will run in GitHub Actions when you push to preview. "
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
echo "   - Run './build.sh' again to test all services"
echo "   - Use individual flags: --express-api-only, --squib-only, or --sigma-engine-only" 
