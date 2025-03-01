#!/bin/bash
set -e

COMPOSE_FILE="agent-api/compose.dev.yaml"

echo "Reverting $COMPOSE_FILE to use latest images"

# Update vector image
sed -i.bak "s|image: magacek/dev-vector:[0-9]\{8\}-[a-f0-9]\{7\}|image: magacek/dev-vector:latest|g" $COMPOSE_FILE

# Update scrapper image
sed -i.bak "s|image: magacek/dev-scrapper:[0-9]\{8\}-[a-f0-9]\{7\}|image: magacek/dev-scrapper:latest|g" $COMPOSE_FILE

# Update manager image
sed -i.bak "s|image: magacek/dev-squib:[0-9]\{8\}-[a-f0-9]\{7\}|image: magacek/dev-squib:latest|g" $COMPOSE_FILE

# Update eliza image
sed -i.bak "s|image: magacek/dev-eliza:[0-9]\{8\}-[a-f0-9]\{7\}|image: magacek/dev-eliza:latest|g" $COMPOSE_FILE

# Remove backup file
rm "${COMPOSE_FILE}.bak"

echo "Reverted $COMPOSE_FILE to use latest images"
echo "You can now run 'docker-compose -f $COMPOSE_FILE up -d' to use the latest version" 