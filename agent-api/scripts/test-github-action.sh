#!/bin/bash
set -e

# Check if act is installed
if ! command -v act &> /dev/null; then
  echo "Error: 'act' is not installed"
  echo "Please install it with: brew install act"
  exit 1
fi

# Set up environment variables for act
export DOCKER_USERNAME="magacek"
# Note: For a real test, you would need to set DOCKER_PASSWORD
# This is just for testing the workflow structure, not actual pushing

echo "Testing GitHub Actions workflow locally using act..."
echo "Note: This will not actually push to Docker Hub"

# Run the GitHub Actions workflow locally
cd $(git rev-parse --show-toplevel)
act push \
  --workflows .github/workflows/build-and-push.yml \
  --secret DOCKER_USERNAME=$DOCKER_USERNAME \
  --secret DOCKER_PASSWORD="dummy_password" \
  --platform ubuntu-latest=catthehacker/ubuntu:act-latest \
  --bind \
  --artifact-server-path /tmp/artifacts \
  --eventpath .github/workflows/test-event.json

echo "GitHub Actions workflow test completed"
echo "Check the output above for any errors" 