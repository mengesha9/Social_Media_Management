#!/bin/bash
set -e

# Log deployment start
echo "Starting deployment at $(date)"

# Change to app directory
cd ~/app/deployment

# Ensure Redis password is set
if [ -z "$REDIS_PASSWORD" ]; then
  echo "Setting Redis password environment variable"
  # Generate a random password if not present (for first-time setup)
  export REDIS_PASSWORD=$(openssl rand -base64 24)
  # Save it to environment file for persistence
  grep -q "REDIS_PASSWORD" ~/.bashrc || echo "export REDIS_PASSWORD=\"$REDIS_PASSWORD\"" >> ~/.bashrc
fi

# Pull the latest images
echo "Pulling latest Docker images..."
docker pull magacek/prod-vector:latest
docker pull magacek/prod-scrapper:latest
docker pull magacek/prod-squib:latest
docker pull magacek/prod-eliza:latest
docker pull magacek/prod-twitter-scraper:latest
docker pull magacek/express-api:latest
docker pull redis:7-alpine

# Check if we need to update docker-compose.yml
if [ -f docker-compose.yml.new ]; then
  echo "Updating docker-compose.yml..."
  mv docker-compose.yml.new docker-compose.yml
fi

# Create .env file if it doesn't exist to store REDIS_PASSWORD
if [ ! -f .env ]; then
  echo "Creating .env file"
  echo "REDIS_PASSWORD=$REDIS_PASSWORD" > .env
else
  # Update REDIS_PASSWORD in .env if it exists
  grep -q "REDIS_PASSWORD" .env && sed -i "s/REDIS_PASSWORD=.*/REDIS_PASSWORD=$REDIS_PASSWORD/" .env || echo "REDIS_PASSWORD=$REDIS_PASSWORD" >> .env
fi

# Remove any existing Docker configs that might conflict
echo "Cleaning up existing Docker configs..."
docker config ls --format "table {{.Name}}" | grep "app-env" | xargs -r docker config rm || true

# Restart services
echo "Restarting services..."
docker compose down
docker compose up -d

# Log deployment completion
echo "Deployment completed at $(date)"