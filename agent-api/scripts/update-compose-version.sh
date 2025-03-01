#!/bin/bash
set -e

# Check if version is provided
if [ -z "$1" ]; then
  echo "Error: Version tag not provided"
  echo "Usage: $0 <version-tag>"
  echo "Example: $0 20230601-a1b2c3d"
  exit 1
fi

VERSION_TAG=$1
COMPOSE_FILE="agent-api/compose.dev.yaml"

echo "Updating $COMPOSE_FILE with version: $VERSION_TAG"

# Update vector image
sed -i.bak "s|image: magacek/dev-vector:latest|image: magacek/dev-vector:$VERSION_TAG|g" $COMPOSE_FILE

# Update scrapper image
sed -i.bak "s|image: magacek/dev-scrapper:latest|image: magacek/dev-scrapper:$VERSION_TAG|g" $COMPOSE_FILE

# Update manager image
sed -i.bak "s|image: magacek/dev-squib:latest|image: magacek/dev-squib:$VERSION_TAG|g" $COMPOSE_FILE

# Update eliza image
sed -i.bak "s|image: magacek/dev-eliza:latest|image: magacek/dev-eliza:$VERSION_TAG|g" $COMPOSE_FILE

# Remove backup file
rm "${COMPOSE_FILE}.bak"

echo "Updated $COMPOSE_FILE with version: $VERSION_TAG"
echo "You can now run 'docker-compose -f $COMPOSE_FILE up -d' to use the specified version" 