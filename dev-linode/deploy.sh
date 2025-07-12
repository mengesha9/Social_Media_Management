#!/usr/bin/env bash
set -euo pipefail

# ————————————————————————————————
# CONFIGURATION
# ————————————————————————————————
STACK_NAME="staging-stack"
COMPOSE_FILE="docker-compose.yml"
LOG_FILE="/home/adminuser/app/deployment/logs/deploy.log"

# Create logs directory if it doesn't exist
mkdir -p ~/app/deployment/logs

# Function to check and clean stuck tasks
check_and_clean_stuck_tasks() {
    echo "[$(date)] Checking for stuck pending tasks..." | tee -a "$LOG_FILE"
    
    for service in $(docker service ls --format '{{.Name}}' | grep "^${STACK_NAME}_"); do
        STUCK_PENDING=$(docker service ps $service --no-trunc --format "{{.CurrentState}}" | grep -c "no suitable node" || true)
        
        if [ "$STUCK_PENDING" -gt 0 ]; then
            echo "[$(date)] WARNING: Service $service has stuck pending tasks" | tee -a "$LOG_FILE"
            
            RUNNING_COUNT=$(docker service ps $service --filter "desired-state=running" --format "{{.CurrentState}}" | grep -c "Running" || true)
            DESIRED_REPLICAS=$(docker service inspect $service --format '{{.Spec.Mode.Replicated.Replicas}}')
            
            if [ "$RUNNING_COUNT" -ge "$DESIRED_REPLICAS" ] && [ "$STUCK_PENDING" -gt 0 ]; then
                echo "[$(date)] Cleaning up stuck tasks for $service..." | tee -a "$LOG_FILE"
                docker service update --force $service >/dev/null 2>&1
                sleep 5
            fi
        fi
    done
}

# Log deployment start
echo "[$(date)] Starting Docker Swarm deployment for staging environment..." | tee -a "$LOG_FILE"

# Pull the latest preview env from Vercel
echo "[$(date)] Pulling env variables from Vercel" | tee -a "$LOG_FILE"
vercel env pull .env --yes --environment=preview

# Load environment variables for docker stack to process
echo "[$(date)] Loading environment variables..." | tee -a "$LOG_FILE"
set -a
source .env
set +a

# Create Docker config from .env file
echo "[$(date)] Creating Docker config from environment file..." | tee -a "$LOG_FILE"
TEMP_CONFIG_NAME="app-env-staging-$(date +%s)"
docker config create $TEMP_CONFIG_NAME .env

# Update docker-compose.yml to use the new config
echo "[$(date)] Updating docker-compose configuration..." | tee -a "$LOG_FILE"
# Store the current config name for restoration later
ORIGINAL_CONFIG_NAME=$(grep -A2 "app-env:" docker-compose.yml | grep "name:" | sed 's/.*name: //' | tr -d ' ')
# Use a more specific sed to target only the configs section at the end
sed -i '/^configs:/,$ s/name: app-env-staging.*/name: '"$TEMP_CONFIG_NAME"'/' docker-compose.yml

# ————————————————————————————————
# CLEANUP
# ————————————————————————————————

# Stop any existing docker-compose services
echo "[$(date)] Stopping existing services..." | tee -a "$LOG_FILE"
if [ -f "docker-compose.yml" ]; then
    docker-compose down -v --remove-orphans 2>/dev/null || true
fi

# Clean up containers and networks
echo "[$(date)] Cleaning up resources..." | tee -a "$LOG_FILE"
docker container prune -f

# Remove existing stack and wait for complete removal
if docker stack ls --format "{{.Name}}" | grep -q "^${STACK_NAME}$"; then
    echo "[$(date)] Removing existing stack..." | tee -a "$LOG_FILE"
    docker stack rm ${STACK_NAME}
    while docker stack ls --format "{{.Name}}" | grep -q "^${STACK_NAME}$"; do
        sleep 2
    done
fi

# Create the network if it doesn't exist
echo "[$(date)] Setting up network..." | tee -a "$LOG_FILE"
if ! docker network inspect ${STACK_NAME}_backend >/dev/null 2>&1; then
    docker network create --driver overlay --attachable --opt encrypted=true ${STACK_NAME}_backend
else
    echo "[$(date)] Network ${STACK_NAME}_backend already exists" | tee -a "$LOG_FILE"
fi

# ————————————————————————————————
# UPDATE IMAGES
# ————————————————————————————————

echo "[$(date)] Pulling latest images in parallel..." | tee -a "$LOG_FILE"
# Pull images in parallel to speed up deployment
docker pull magacek/staging-squib:latest &
docker pull magacek/staging-sigma-engine:latest &
docker pull magacek/staging-express-api:latest &
docker pull dockersamples/visualizer:latest &

# Wait for all pulls to complete
wait
echo "[$(date)] All images pulled successfully" | tee -a "$LOG_FILE"

# ————————————————————————————————
# DEPLOY STACK
# ————————————————————————————————

# Check for stuck tasks before deployment
check_and_clean_stuck_tasks

echo "[$(date)] Processing stack file with environment variables..." | tee -a "$LOG_FILE"
mkdir -p temp
docker stack config -c ${COMPOSE_FILE} > temp/processed-stack.yml

echo "[$(date)] Deploying stack: ${STACK_NAME}..." | tee -a "$LOG_FILE"
# Process the stack file with environment variables
docker stack deploy --with-registry-auth --prune --resolve-image always -c temp/processed-stack.yml ${STACK_NAME}

# Clean up temp file
rm -f temp/processed-stack.yml

# ————————————————————————————————
# MONITORING AND VERIFICATION
# ————————————————————————————————

echo "[$(date)] Waiting for services to start..." | tee -a "$LOG_FILE"
sleep 10

# Monitor deployment progress
max_attempts=60  # Increased from 30 to 60 (10 minutes instead of 5)
attempt=0
while [ $attempt -lt $max_attempts ]; do
    # Count services with 2/2 replicas (excluding visualizer which has 1/1)
    # Use || true to prevent grep from causing script exit when no matches found
    running_count=$(docker stack services ${STACK_NAME} --format "{{.Name}} {{.Replicas}}" | grep -E "(2/2|1/1)" | wc -l | tr -d '[:space:]' || true)
    # Ensure running_count has a value
    running_count=${running_count:-0}
    
    if [ "${running_count}" -eq 4 ]; then
        echo "[$(date)] All services are running!" | tee -a "$LOG_FILE"
        break
    fi
    
    echo "[$(date)] Waiting for services... (${running_count}/4 services ready)" | tee -a "$LOG_FILE"
    
    # Show more detailed status every 30 seconds
    if [ $((attempt % 3)) -eq 0 ]; then
        echo "[$(date)] Detailed service status:" | tee -a "$LOG_FILE"
        docker stack services ${STACK_NAME} --format "table {{.Name}}\t{{.Replicas}}" | tee -a "$LOG_FILE" || true
    fi
    
    sleep 10
    ((attempt=$attempt+1))
done

if [ $attempt -eq $max_attempts ]; then
    echo "[$(date)] WARNING: Service startup timeout reached after $((max_attempts * 10)) seconds" | tee -a "$LOG_FILE"
    echo "[$(date)] Current service status:" | tee -a "$LOG_FILE"
    docker stack services ${STACK_NAME} | tee -a "$LOG_FILE"
    echo "[$(date)] Checking for failed tasks:" | tee -a "$LOG_FILE"
    docker stack ps ${STACK_NAME} --no-trunc --filter "desired-state=shutdown" | tee -a "$LOG_FILE"
    check_and_clean_stuck_tasks
    exit 1  # Exit with error code if timeout is reached
fi

# Clean up old configs (keep last 3)
echo "[$(date)] Cleaning up old configs..." | tee -a "$LOG_FILE"
CONFIG_COUNT=$(docker config ls --format '{{.Name}}' | grep "^app-env-staging-" | wc -l)
if [ "$CONFIG_COUNT" -gt 3 ]; then
    docker config ls --format '{{.Name}} {{.CreatedAt}}' | grep "^app-env-staging-" | grep -v "$TEMP_CONFIG_NAME" | sort -k2 | head -n $(($CONFIG_COUNT - 3)) | awk '{print $1}' | xargs -r docker config rm || true
fi

# ————————————————————————————————
# FINAL STATUS
# ————————————————————————————————

echo "[$(date)] Final service status:" | tee -a "$LOG_FILE"
docker stack services ${STACK_NAME} | tee -a "$LOG_FILE"

echo "[$(date)] Service endpoints:" | tee -a "$LOG_FILE"
echo "  - Manager: http://localhost:8080" | tee -a "$LOG_FILE"
echo "  - Express API: Internal only (port 8081)" | tee -a "$LOG_FILE"
echo "  - Visualizer: http://localhost:8090" | tee -a "$LOG_FILE"

# Restore original docker-compose.yml
echo "[$(date)] Restoring original docker-compose.yml..." | tee -a "$LOG_FILE"
sed -i '/^configs:/,$ s/name: '"$TEMP_CONFIG_NAME"'.*/name: '"$ORIGINAL_CONFIG_NAME"'/' docker-compose.yml

echo "[$(date)] Deployment completed!" | tee -a "$LOG_FILE"

# ————————————————————————————————
# DEBUGGING HELP
# ————————————————————————————————

echo "" | tee -a "$LOG_FILE"
echo "Useful debugging commands:" | tee -a "$LOG_FILE"
echo "  - View stack status: docker stack ps ${STACK_NAME}" | tee -a "$LOG_FILE"
echo "  - View service logs: docker service logs -f ${STACK_NAME}_<service_name>" | tee -a "$LOG_FILE"
echo "  - Scale a service: docker service scale ${STACK_NAME}_<service_name>=N" | tee -a "$LOG_FILE"
echo "  - Remove stack: docker stack rm ${STACK_NAME}" | tee -a "$LOG_FILE"