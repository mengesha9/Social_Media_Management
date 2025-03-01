#!/bin/bash
set -e

# Configuration
DOCKER_USERNAME="magacek"
REPO_ROOT=$(git rev-parse --show-toplevel)
AGENT_API_DIR="$REPO_ROOT/agent-api"
SCRAPPER_DIR="$REPO_ROOT/scrapper"
ELIZA_DIR="$REPO_ROOT/eliza"
DRY_RUN=false

# Parse command line arguments
while [[ $# -gt 0 ]]; do
  case $1 in
    --dry-run)
      DRY_RUN=true
      shift
      ;;
    *)
      shift
      ;;
  esac
done

# Check if Docker is running
if ! docker info > /dev/null 2>&1; then
  echo "Error: Docker is not running or not accessible"
  exit 1
fi

# Check if logged in to Docker Hub (skip in dry-run mode)
if [[ "$DRY_RUN" == "false" ]]; then
  if ! docker info | grep -q "Username: $DOCKER_USERNAME"; then
    echo "Error: Not logged in to Docker Hub as $DOCKER_USERNAME"
    echo "Please run 'docker login' first"
    exit 1
  fi
fi

# Generate version tag (date + commit hash)
COMMIT_HASH=$(git rev-parse --short HEAD)
DATE_TAG=$(date +"%Y%m%d")
VERSION_TAG="${DATE_TAG}-${COMMIT_HASH}"
COMMIT_MSG=$(git log -1 --pretty=%B | head -n 1)

echo "Building and pushing images with version: $VERSION_TAG"
echo "Commit message: $COMMIT_MSG"
if [[ "$DRY_RUN" == "true" ]]; then
  echo "DRY RUN MODE: Images will be built but not pushed to Docker Hub"
fi

# Function to build and push an image
build_and_push() {
  local service_name=$1
  local context_dir=$2
  local dockerfile=$3
  local target=$4
  local platform=$5

  echo "Building $service_name image..."
  
  if [[ "$DRY_RUN" == "true" ]]; then
    # In dry-run mode, just echo what would be done
    echo "Would run: docker buildx build --platform $platform $([ -n "$target" ] && echo "--target $target") -t $DOCKER_USERNAME/dev-$service_name:latest -t $DOCKER_USERNAME/dev-$service_name:$VERSION_TAG -f $dockerfile $context_dir --load"
    echo "Would push: $DOCKER_USERNAME/dev-$service_name:latest"
    echo "Would push: $DOCKER_USERNAME/dev-$service_name:$VERSION_TAG"
  else
    # In normal mode, execute the commands
    # Build the image
    if [ -n "$target" ]; then
      docker buildx build --platform $platform --target $target -t $DOCKER_USERNAME/dev-$service_name:latest -t $DOCKER_USERNAME/dev-$service_name:$VERSION_TAG -f $dockerfile $context_dir
    else
      docker buildx build --platform $platform -t $DOCKER_USERNAME/dev-$service_name:latest -t $DOCKER_USERNAME/dev-$service_name:$VERSION_TAG -f $dockerfile $context_dir
    fi
    
    # Push the images
    echo "Pushing $service_name image..."
    docker push "$DOCKER_USERNAME/dev-$service_name:latest"
    docker push "$DOCKER_USERNAME/dev-$service_name:$VERSION_TAG"
  fi
  
  echo "$service_name image processed successfully"
}

# Build and push vector image
cd $AGENT_API_DIR
build_and_push "vector" "." "config/vector.Dockerfile" "" "linux/amd64"

# Build and push manager image
build_and_push "squib" "." "Dockerfile" "dev" "linux/amd64"

# Build and push scrapper image
cd $SCRAPPER_DIR
build_and_push "scrapper" "." "Dockerfile" "dev" "linux/amd64"

# Build and push eliza image
cd $ELIZA_DIR
build_and_push "eliza" "." "Dockerfile" "dev" "linux/amd64"

echo "All images processed successfully!"
if [[ "$DRY_RUN" == "true" ]]; then
  echo "DRY RUN COMPLETED: No images were actually built or pushed"
else
  echo "All images built and pushed successfully!"
fi
echo "Version: $VERSION_TAG"
echo "You can use this version in your compose file by updating the image tags"

# Create a version file for reference
echo "# Development Images Version" > "$REPO_ROOT/VERSION.md"
echo "Date: $(date)" >> "$REPO_ROOT/VERSION.md"
echo "Version Tag: $VERSION_TAG" >> "$REPO_ROOT/VERSION.md"
echo "Commit: $COMMIT_HASH" >> "$REPO_ROOT/VERSION.md"
echo "Commit Message: $COMMIT_MSG" >> "$REPO_ROOT/VERSION.md"
echo "Version file created at $REPO_ROOT/VERSION.md" 