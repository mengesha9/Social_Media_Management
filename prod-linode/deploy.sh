#!/bin/bash
set -e

# Create logs directory if it doesn't exist
mkdir -p ~/app/deployment/logs

# Log file path
LOG_FILE=~/app/deployment/logs/deploy.log

echo "[$(date)] Starting swarm deployment with environment sync..." | tee -a "$LOG_FILE"

# Create the .env file directory if it doesn't exist
mkdir -p ~/app/deployment

# Pull environment variables from Vercel
echo "[$(date)] Pulling environment variables from Vercel..." | tee -a "$LOG_FILE"
vercel env pull ~/app/deployment/.env --yes --environment=production

# Ensure the .env file exists
if [ ! -f ~/app/deployment/.env ]; then
    echo "[$(date)] ERROR: Failed to pull environment variables from Vercel" | tee -a "$LOG_FILE"
    exit 1
fi

echo "[$(date)] Successfully pulled environment variables" | tee -a "$LOG_FILE"

# Export environment variables for docker stack config to process
# Use a safer method that handles special characters properly
echo "[$(date)] Loading environment variables..." | tee -a "$LOG_FILE"
set -a
source ~/app/deployment/.env
set +a

# Create a new config with timestamp
TEMP_CONFIG_NAME="app-env-temp-$(date +%s)"
echo "[$(date)] Creating temporary config: $TEMP_CONFIG_NAME..." | tee -a "$LOG_FILE"
docker config create $TEMP_CONFIG_NAME ~/app/deployment/.env

# Create a fresh copy of docker-compose.yml to work with
echo "[$(date)] Creating a clean docker-compose.yml file for modification..." | tee -a "$LOG_FILE"
cp ~/app/deployment/docker-compose.yml ~/app/deployment/docker-compose.yml.original

# Create a temporary deployment version
DEPLOY_TIMESTAMP=$(date +%Y%m%d%H%M%S)
echo "[$(date)] Creating deployment version: $DEPLOY_TIMESTAMP" | tee -a "$LOG_FILE"

# Clean version of docker-compose.yml without labels - maintain a copy of the original
echo "[$(date)] Updating docker-compose.yml..." | tee -a "$LOG_FILE"
cat ~/app/deployment/docker-compose.yml.original | grep -v "labels:" | grep -v "com.app.deploy.timestamp:" > ~/app/deployment/docker-compose.yml

# Count active nodes in the swarm
ACTIVE_NODES=$(docker node ls --format '{{.Hostname}} {{.Status}} {{.Availability}}' | grep "Ready Active" | wc -l)
echo "[$(date)] Detected $ACTIVE_NODES active nodes in swarm" | tee -a "$LOG_FILE"

# Adjust placement constraints based on active node count
echo "[$(date)] Adjusting placement constraints based on node availability..." | tee -a "$LOG_FILE"
if [ "$ACTIVE_NODES" -lt 2 ]; then
  echo "[$(date)] Not enough nodes for distribution (have $ACTIVE_NODES, need at least 2). Removing max_replicas_per_node constraints." | tee -a "$LOG_FILE"
  sed -i 's/max_replicas_per_node: 1/max_replicas_per_node: 2/g' ~/app/deployment/docker-compose.yml
fi

# Update the config section at the bottom of the file
echo "[$(date)] Updating config references..." | tee -a "$LOG_FILE"
# Find and remove the configs section
sed -i '/^configs:/,$d' ~/app/deployment/docker-compose.yml
# Add the updated configs section
cat >> ~/app/deployment/docker-compose.yml << EOF

configs:
  app-env:
    external: true
    name: $TEMP_CONFIG_NAME
EOF

# Update image tags
echo "[$(date)] Updating image tags..." | tee -a "$LOG_FILE"
sed -i 's/magacek\/prod-eliza:prod-[a-zA-Z0-9_-]*/magacek\/prod-eliza:latest/g' ~/app/deployment/docker-compose.yml
sed -i 's/magacek\/express-api:prod-[a-zA-Z0-9_-]*/magacek\/express-api:latest/g' ~/app/deployment/docker-compose.yml
sed -i 's/magacek\/prod-squib:prod-[a-zA-Z0-9_-]*/magacek\/prod-squib:latest/g' ~/app/deployment/docker-compose.yml

# Add deployment labels to each service
echo "[$(date)] Adding deployment timestamp labels to services..." | tee -a "$LOG_FILE"
for service in manager eliza-v2 express-api visualizer visualizer-auth; do
  echo "[$(date)] Adding label to $service..." | tee -a "$LOG_FILE"
  sed -i "/^  $service:/,/deploy:/s/deploy:/deploy:\n      labels:\n        com.app.deploy.timestamp: \"$DEPLOY_TIMESTAMP\"/g" ~/app/deployment/docker-compose.yml
done

# Validate the YAML syntax using docker stack config
echo "[$(date)] Validating docker-compose.yml with docker stack config..." | tee -a "$LOG_FILE"
if ! docker stack config -c ~/app/deployment/docker-compose.yml > /dev/null; then
  echo "[$(date)] ERROR: Invalid docker-compose.yml file. Reverting changes..." | tee -a "$LOG_FILE"
  mv ~/app/deployment/docker-compose.yml.original ~/app/deployment/docker-compose.yml
  exit 1
fi

# Process the stack file with new environment variables
echo "[$(date)] Processing stack file with environment variables..." | tee -a "$LOG_FILE"
mkdir -p ~/app/deployment/temp
docker stack config -c ~/app/deployment/docker-compose.yml > ~/app/deployment/temp/processed-stack.yml

# Deploy the processed stack (this updates both images AND environment)
echo "[$(date)] Deploying stack to swarm..." | tee -a "$LOG_FILE"
# Remove --detach flag to wait for deployment to complete
docker stack deploy --with-registry-auth --prune --resolve-image always -c ~/app/deployment/temp/processed-stack.yml mystack

# Wait for stack deployment to complete
echo "[$(date)] Waiting for stack deployment to complete..." | tee -a "$LOG_FILE"
sleep 30

# Configure global update policy for all services to ensure proper restarts
echo "[$(date)] Configuring update policies for services..." | tee -a "$LOG_FILE"
for service in $(docker service ls --format '{{.Name}}' | grep "^mystack_"); do
    echo "[$(date)] Configuring update strategy for: $service" | tee -a "$LOG_FILE"
    # Use stop-first with failure tolerance and proper delay settings
    # Add --force flag to ensure service recreation
    docker service update \
        --force \
        --update-parallelism 1 \
        --update-delay 10s \
        --update-order stop-first \
        --update-failure-action continue \
        --update-max-failure-ratio 0.3 \
        --label-add "com.app.last_updated=$(date +%Y-%m-%dT%H:%M:%S)" \
        $service || true
done

# Wait for service updates to complete
echo "[$(date)] Waiting for service updates to complete..." | tee -a "$LOG_FILE"
sleep 30

# Verify services are running
echo "[$(date)] Verifying services status..." | tee -a "$LOG_FILE"
docker service ls

# Clean up old configs (keep the last 3)
echo "[$(date)] Cleaning up old configs..." | tee -a "$LOG_FILE"
CONFIG_COUNT=$(docker config ls --format '{{.Name}}' | grep "^app-env-temp-" | wc -l)
if [ "$CONFIG_COUNT" -gt 3 ]; then
  echo "[$(date)] Found $CONFIG_COUNT configs, cleaning up old ones..." | tee -a "$LOG_FILE"
  docker config ls --format '{{.Name}} {{.CreatedAt}}' | grep "^app-env-temp-" | sort -k2 | head -n $(($CONFIG_COUNT - 3)) | awk '{print $1}' | xargs -r docker config rm
fi

# Restore the original docker-compose.yml
echo "[$(date)] Restoring original docker-compose.yml..." | tee -a "$LOG_FILE"
mv ~/app/deployment/docker-compose.yml.original ~/app/deployment/docker-compose.yml

# Check if both nodes are available in the swarm
NODE_COUNT=$(docker node ls --format '{{.Hostname}}' | grep -v "^$" | wc -l)
ACTIVE_NODES=$(docker node ls --format '{{.Hostname}} {{.Status}} {{.Availability}}' | grep "Ready Active" | wc -l)

echo "[$(date)] Swarm has $NODE_COUNT nodes, $ACTIVE_NODES active" | tee -a "$LOG_FILE"

# Update the stack metrics JSON file for monitoring
METRICS_DIR=~/app/monitoring/state
mkdir -p $METRICS_DIR

cat > "$METRICS_DIR/swarm_metrics.json" <<EOF
{
    "timestamp": $(date +%s),
    "node_count": $NODE_COUNT,
    "active_nodes": $ACTIVE_NODES,
    "services": $(docker service ls --format '{{.Name}}' | wc -l),
    "last_deployment": "$(date)"
}
EOF

echo "[$(date)] Updated swarm metrics" | tee -a "$LOG_FILE"
echo "[$(date)] Swarm deployment completed with environment sync" | tee -a "$LOG_FILE"

# Record the last successful deployment time
echo $(date +%s) > "$METRICS_DIR/last_successful_deployment"

# Comprehensive cleanup section
echo "[$(date)] Starting cleanup of old resources..." | tee -a "$LOG_FILE"

# Define age threshold for cleanup (default: 7 days)
CLEANUP_AGE=${CLEANUP_AGE:-"168h"} # 7 days in hours
echo "[$(date)] Cleaning up resources older than $CLEANUP_AGE..." | tee -a "$LOG_FILE"

# Get running services to ensure we don't remove their images
RUNNING_IMAGES=$(docker service ls --format '{{.Image}}' | sort -u)
echo "[$(date)] Preserving images for running services: $(echo $RUNNING_IMAGES | tr '\n' ' ')" | tee -a "$LOG_FILE"

# Remove stopped containers
echo "[$(date)] Removing stopped containers..." | tee -a "$LOG_FILE"
docker container prune --force

# Remove dangling images
echo "[$(date)] Removing dangling images..." | tee -a "$LOG_FILE"
docker image prune --force

# Remove old unused images (but keep images used by running containers)
echo "[$(date)] Removing unused images older than $CLEANUP_AGE..." | tee -a "$LOG_FILE"
docker image prune --all --force --filter "until=$CLEANUP_AGE"

# Remove unused networks (careful with external networks)
echo "[$(date)] Removing unused networks..." | tee -a "$LOG_FILE"
docker network prune --force --filter "until=$CLEANUP_AGE"

# SAFETY: Volumes contain data, so we don't automatically prune them
# Uncomment and run manually when needed
# echo "[$(date)] Removing unused volumes..." | tee -a "$LOG_FILE"
# docker volume prune --force --filter "label!=keep"

# Get system stats after cleanup
echo "[$(date)] System status after cleanup:" | tee -a "$LOG_FILE"
docker system df | tee -a "$LOG_FILE"

echo "[$(date)] Cleanup completed" | tee -a "$LOG_FILE"
