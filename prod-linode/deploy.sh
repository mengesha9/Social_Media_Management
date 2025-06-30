#!/bin/bash
set -e
# Log deployment start
echo "Starting deployment at $(date)"
# Pull the latest preview env from Vercel
echo "[$(date)] Pulling env variables from Vercel"
vercel env pull ~/app/deployment/.env --yes --environment=production
# Temporarily disable Docker Content Trust (we’re using unsigned images)
export DOCKER_CONTENT_TRUST=0
# ————————————————————————————————
#  TEAR DOWN
# ————————————————————————————————
echo "[$(date)] Stopping existing containers (remove orphans & volumes)…"
docker compose down -v --remove-orphans --volumes
echo "[$(date)] Pruning unused containers and networks…"
docker container prune 
docker network prune 
echo "[$(date)] Pruning unused volumes…"
docker volume prune 

docker image prune

# ————————————————————————————————
#  UPDATE IMAGES
# ————————————————————————————————
# Pull the latest images
echo "Pulling latest Docker images..."
docker pull magacek/prod-squib:latest
docker pull magacek/prod-eliza:latest
docker pull magacek/express-api:latest
# Check if we need to update docker-compose.yml

# ————————————————————————————————
#  START UP
# ————————————————————————————————
echo "[$(date)] Starting services in detached mode…"
docker compose up -d
echo "[$(date)] Checking service status…"
docker compose ps
# Log deployment completion
echo "Deployment completed at $(date)"i
# ————————————————————————————————
#  TRIGGER DEPLOYMENT ON OTHER NODE
# ————————————————————————————————
echo "----------------------------------------------------"
# ————————————————————————————————
#  TRIGGER DEPLOYMENT ON OTHER NODE
# ————————————————————————————————
echo "[$(date)] Syncing configuration to second node..."
# Copy docker-compose.yml to the second node
echo "[$(date)] Copying docker-compose.yml to second node..."
scp -o ConnectTimeout=10 -o StrictHostKeyChecking=no docker-compose.yml adminuser@172.233.223.164:~/app/deployment/docker-compose.yml
# Optional: Copy any other config files you might have
# scp -o ConnectTimeout=10 -o StrictHostKeyChecking=no nginx.conf adminuser@172.233.209.253:~/app/deployment/
echo "[$(date)] Triggering deployment on second node..."
# Execute deployment on the second node
ssh -o ConnectTimeout=10 -o StrictHostKeyChecking=no adminuser@172.233.223.164 "cd ~/app/deployment && ./deploy.sh"
# Option 2: If you want to handle errors gracefully
# if ssh -o ConnectTimeout=10 -o StrictHostKeyChecking=no adminuser@172.233.209.253 "cd ~/app/deployment && ./deploy.sh"; then
#     echo "[$(date)] Remote deployment completed successfully"
# else
#     echo "[$(date)] WARNING: Remote deployment failed on 172.233.209.253"
#     echo "You may need to deploy manually on the second node"
# fi