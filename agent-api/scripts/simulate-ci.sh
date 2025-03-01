#!/bin/bash
set -e

# Configuration
DOCKER_USERNAME="magacek"
REPO_ROOT=$(git rev-parse --show-toplevel)
AGENT_API_DIR="$REPO_ROOT/agent-api"
SCRAPPER_DIR="$REPO_ROOT/scrapper"
ELIZA_DIR="$REPO_ROOT/eliza"

# Check if Docker is running
if ! docker info > /dev/null 2>&1; then
  echo "Error: Docker is not running or not accessible"
  exit 1
fi

# Generate version tag (date + commit hash)
COMMIT_HASH=$(git rev-parse --short HEAD)
DATE_TAG=$(date +"%Y%m%d")
VERSION_TAG="${DATE_TAG}-${COMMIT_HASH}"
COMMIT_MSG=$(git log -1 --pretty=%B | head -n 1)

echo "=== SIMULATING GITHUB ACTIONS CI/CD PIPELINE ==="
echo "This script simulates what the GitHub Actions workflow would do"
echo "without actually pushing to Docker Hub"
echo ""
echo "Version: $VERSION_TAG"
echo "Commit message: $COMMIT_MSG"
echo ""

# Function to simulate building an image
simulate_build() {
  local service_name=$1
  local context_dir=$2
  local dockerfile=$3
  local target=$4
  local platform=$5

  echo "=== STEP: Building $service_name image ==="
  echo "Context: $context_dir"
  echo "Dockerfile: $dockerfile"
  echo "Target: $target"
  echo "Platform: $platform"
  echo "Tags:"
  echo "  - $DOCKER_USERNAME/dev-$service_name:latest"
  echo "  - $DOCKER_USERNAME/dev-$service_name:$VERSION_TAG"
  echo "  - $DOCKER_USERNAME/dev-$service_name:$COMMIT_HASH"
  echo ""
  
  # Simulate a successful build
  sleep 1
  echo "✅ Build successful"
  echo ""
}

# Function to simulate pushing an image
simulate_push() {
  local service_name=$1
  
  echo "=== STEP: Pushing $service_name image ==="
  echo "Tags:"
  echo "  - $DOCKER_USERNAME/dev-$service_name:latest"
  echo "  - $DOCKER_USERNAME/dev-$service_name:$VERSION_TAG"
  echo "  - $DOCKER_USERNAME/dev-$service_name:$COMMIT_HASH"
  echo ""
  
  # Simulate a successful push
  sleep 1
  echo "✅ Push successful"
  echo ""
}

# Simulate the GitHub Actions workflow
echo "=== WORKFLOW: Checkout code ==="
echo "✅ Code checked out successfully"
echo ""

echo "=== WORKFLOW: Set up Docker Buildx ==="
echo "✅ Docker Buildx set up successfully"
echo ""

echo "=== WORKFLOW: Login to Docker Hub ==="
echo "✅ Logged in to Docker Hub as $DOCKER_USERNAME"
echo ""

# Simulate building and pushing vector image
simulate_build "vector" "$AGENT_API_DIR" "config/vector.Dockerfile" "" "linux/amd64"
simulate_push "vector"

# Simulate building and pushing manager image
simulate_build "squib" "$AGENT_API_DIR" "Dockerfile" "dev" "linux/amd64"
simulate_push "squib"

# Simulate building and pushing scrapper image
simulate_build "scrapper" "$SCRAPPER_DIR" "Dockerfile" "dev" "linux/amd64"
simulate_push "scrapper"

# Simulate building and pushing eliza image
simulate_build "eliza" "$ELIZA_DIR" "Dockerfile" "dev" "linux/amd64"
simulate_push "eliza"

echo "=== WORKFLOW: Generate Version Tag ==="
echo "Version Tag: $VERSION_TAG"
echo "✅ Version tag generated successfully"
echo ""

echo "=== WORKFLOW: Create Version File ==="
# Actually create the version file
echo "# Development Images Version" > "$REPO_ROOT/VERSION.md"
echo "Date: $(date)" >> "$REPO_ROOT/VERSION.md"
echo "Version Tag: $VERSION_TAG" >> "$REPO_ROOT/VERSION.md"
echo "Commit: $COMMIT_HASH" >> "$REPO_ROOT/VERSION.md"
echo "Commit Message: $COMMIT_MSG" >> "$REPO_ROOT/VERSION.md"
echo "✅ Version file created at $REPO_ROOT/VERSION.md"
echo ""

echo "=== WORKFLOW: Upload Version File as Artifact ==="
echo "✅ Version file uploaded as artifact"
echo ""

echo "=== SIMULATION COMPLETED SUCCESSFULLY ==="
echo "This simulation shows what would happen when the GitHub Actions workflow runs"
echo "To actually build and push the images, you would need to:"
echo "1. Push your changes to the main branch"
echo "2. Set up the DOCKER_USERNAME and DOCKER_PASSWORD secrets in your GitHub repository"
echo ""
echo "To test building the images locally without pushing, run:"
echo "./agent-api/scripts/build-and-push.sh --dry-run"
echo ""
echo "To actually build and push the images locally, run:"
echo "./agent-api/scripts/build-and-push.sh" 