#!/bin/bash
set -e

# Log deployment start
echo "Starting deployment at $(date)"

# Pull the latest images - without requiring Docker Content Trust
echo "Pulling latest Docker images..."
# Temporarily disable Docker Content Trust since your images aren't signed
export DOCKER_CONTENT_TRUST=0

docker pull redis:7-alpine
docker pull magacek/staging-vector:latest
docker pull magacek/staging-scrapper:latest
docker pull magacek/staging-squib:latest
docker pull magacek/staging-eliza:latest
docker pull magacek/staging-express-api:latest
docker pull magacek/staging-twitter-scraper:latest

# Stop and remove existing containers
echo "Stopping existing containers..."
docker compose down || true

# Start the services
echo "Starting services..."
docker compose up -d

# Run security scan
echo "Running security scan..."
./scan-containers.sh

# Check if services are running
echo "Checking service status..."
docker compose ps

# Log deployment end
echo "Deployment completed at $(date)"