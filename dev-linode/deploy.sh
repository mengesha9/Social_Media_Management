#!/usr/bin/env bash
set -euo pipefail

# ————————————————————————————————
#  CONFIGURATION
# ————————————————————————————————

# Log deployment start
echo "[$(date)] Starting deployment…"

# Pull the latest preview env from Vercel
echo "[$(date)] Pulling env variables from Vercel"
vercel env pull .env.preview --yes --environment=preview

# Temporarily disable Docker Content Trust (we’re using unsigned images)
export DOCKER_CONTENT_TRUST=0

# ————————————————————————————————
#  TEAR DOWN
# ————————————————————————————————

echo "[$(date)] Stopping existing containers (remove orphans & volumes)…"
docker compose down --remove-orphans --volumes || true

echo "[$(date)] Pruning unused containers and networks…"
docker container prune -f
docker network prune -f

# ————————————————————————————————
#  UPDATE IMAGES
# ————————————————————————————————

echo "[$(date)] Pulling latest images via docker compose…"
docker compose pull

# (If you prefer to pull individual images instead, you can uncomment the block below)
# echo "[$(date)] Pulling individual images…"
# docker pull redis:7-alpine
# docker pull magacek/staging-vector:latest
# docker pull magacek/staging-scrapper:latest
# docker pull magacek/staging-squib:latest
# docker pull magacek/staging-eliza:latest
# docker pull magacek/staging-express-api:latest
# docker pull magacek/staging-twitter-scraper:latest

# ————————————————————————————————
#  START UP
# ————————————————————————————————

echo "[$(date)] Starting services in detached mode…"
docker compose up -d

echo "[$(date)] Running security scan…"
./scan-containers.sh

echo "[$(date)] Checking service status…"
docker compose ps

# Log deployment end
echo "[$(date)] Deployment completed."