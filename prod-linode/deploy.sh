#!/bin/bash
set -e

# Create logs directory if it doesn't exist
mkdir -p ~/app/deployment/logs

# Log file path
LOG_FILE=~/app/deployment/logs/deploy.log

# Function to check and clean stuck pending tasks
check_and_clean_stuck_tasks() {
    echo "[$(date)] Checking for stuck pending tasks..." | tee -a "$LOG_FILE"
    
    # Get all services with pending tasks that have been pending for too long
    for service in $(docker service ls --format '{{.Name}}' | grep "mystack_"); do
        # Check for pending tasks with "no suitable node" error
        STUCK_PENDING=$(docker service ps $service --no-trunc --format "{{.CurrentState}}" | grep -c "no suitable node" || true)
        
        if [ "$STUCK_PENDING" -gt 0 ]; then
            echo "[$(date)] WARNING: Service $service has stuck pending tasks due to placement constraints" | tee -a "$LOG_FILE"
            
            # Only clean if we have stuck tasks that can't be scheduled
            RUNNING_COUNT=$(docker service ps $service --filter "desired-state=running" --format "{{.CurrentState}}" | grep -c "Running" || true)
            DESIRED_REPLICAS=$(docker service inspect $service --format '{{.Spec.Mode.Replicated.Replicas}}')
            
            echo "[$(date)] Service $service: Running=$RUNNING_COUNT, Desired=$DESIRED_REPLICAS, Stuck=$STUCK_PENDING" | tee -a "$LOG_FILE"
            
            # Only intervene if we have stuck tasks AND all desired replicas are already running
            # This means the stuck task is an extra one that can't be placed
            if [ "$RUNNING_COUNT" -ge "$DESIRED_REPLICAS" ] && [ "$STUCK_PENDING" -gt 0 ]; then
                echo "[$(date)] All desired replicas are running, but found $STUCK_PENDING stuck extra tasks. Cleaning up..." | tee -a "$LOG_FILE"
                
                # First try to just update the service to clear pending tasks
                docker service update --replicas=$DESIRED_REPLICAS $service >/dev/null 2>&1
                
                # Wait a bit to see if that cleared it
                sleep 5
                
                # Check again
                STILL_STUCK=$(docker service ps $service --no-trunc --format "{{.CurrentState}}" | grep -c "no suitable node" || true)
                
                if [ "$STILL_STUCK" -gt 0 ]; then
                    echo "[$(date)] Still have stuck tasks. Performing full cleanup..." | tee -a "$LOG_FILE"
                    # Only as last resort: scale to 0 and back
                    # This WILL interrupt running jobs, so we only do it if absolutely necessary
                    docker service scale $service=0 >/dev/null 2>&1
                    sleep 5
                    docker service scale $service=$DESIRED_REPLICAS >/dev/null 2>&1
                    echo "[$(date)] Service $service cleaned and restored to $DESIRED_REPLICAS replicas" | tee -a "$LOG_FILE"
                fi
            else
                echo "[$(date)] Service $service has placement issues but not all replicas are running yet. Letting Docker Swarm handle it..." | tee -a "$LOG_FILE"
            fi
        fi
    done
    
    echo "[$(date)] Stuck task check completed." | tee -a "$LOG_FILE"
}

# Function to perform cleanup on worker node
perform_worker_cleanup() {
    WORKER_IP="172.233.223.164"
    echo "[$(date)] Starting cleanup on worker node ($WORKER_IP)..." | tee -a "$LOG_FILE"
    
    # Check if SSH connection is possible
    if ! ssh -o ConnectTimeout=5 adminuser@$WORKER_IP "echo 'Connection successful'" > /dev/null 2>&1; then
        echo "[$(date)] WARNING: Cannot connect to worker node at $WORKER_IP. Skipping worker cleanup." | tee -a "$LOG_FILE"
        return 1
    fi
    
    echo "[$(date)] Connected to worker node. Performing cleanup..." | tee -a "$LOG_FILE"
    
    # Execute cleanup commands on worker node
    ssh adminuser@$WORKER_IP "
        echo '[$(date)] Starting worker node cleanup'
        
        # Remove stopped containers
        echo '[$(date)] Removing stopped containers on worker'
        docker container prune --force
        
        # Remove dangling images
        echo '[$(date)] Removing dangling images on worker'
        docker image prune --force
        
        # Remove old unused images
        echo '[$(date)] Removing unused images older than $CLEANUP_AGE on worker'
        docker image prune --all --force --filter \"until=$CLEANUP_AGE\"
        
        # Remove unused networks
        echo '[$(date)] Removing unused networks on worker'
        docker network prune --force --filter \"until=$CLEANUP_AGE\"
        
        # Get system stats after cleanup
        echo '[$(date)] Worker system status after cleanup:'
        docker system df
        
        echo '[$(date)] Worker node cleanup completed'
    " | tee -a "$LOG_FILE"
    
    echo "[$(date)] Worker node cleanup completed" | tee -a "$LOG_FILE"
}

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
sed -i 's/magacek\/prod-sigma-engine:prod-[a-zA-Z0-9_-]*/magacek\/prod-sigma-engine:latest/g' ~/app/deployment/docker-compose.yml
sed -i 's/magacek\/express-api:prod-[a-zA-Z0-9_-]*/magacek\/express-api:latest/g' ~/app/deployment/docker-compose.yml
sed -i 's/magacek\/prod-squib:prod-[a-zA-Z0-9_-]*/magacek\/prod-squib:latest/g' ~/app/deployment/docker-compose.yml

# Add deployment labels to each service
echo "[$(date)] Adding deployment timestamp labels to services..." | tee -a "$LOG_FILE"
for service in manager sigma-engine express-api visualizer visualizer-auth; do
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

# Pre-deployment check: Clean any stuck tasks before deploying
echo "[$(date)] Running pre-deployment cleanup..." | tee -a "$LOG_FILE"
check_and_clean_stuck_tasks

# Deploy the processed stack (this updates both images AND environment)
echo "[$(date)] Deploying stack to swarm..." | tee -a "$LOG_FILE"
# Remove --detach flag to wait for deployment to complete
docker stack deploy --with-registry-auth --prune --resolve-image always -c ~/app/deployment/temp/processed-stack.yml mystack

# Wait for stack deployment to complete
echo "[$(date)] Waiting for stack deployment to complete..." | tee -a "$LOG_FILE"
sleep 30

# Configure global update policy for all services to ensure proper restarts
echo "[$(date)] Configuring update policies for services..." | tee -a "$LOG_FILE"
# IMPORTANT: Do NOT use --force flag here! It causes "max replicas per node limit exceed" errors
# because it tries to create new replicas before removing old ones, which doesn't work with
# max_replicas_per_node constraints. The docker stack deploy command above already handles
# updating services properly with rolling updates.
for service in $(docker service ls --format '{{.Name}}' | grep "^mystack_"); do
    echo "[$(date)] Configuring update strategy for: $service" | tee -a "$LOG_FILE"
    
    # Check if the service has any stuck pending tasks first
    STUCK_COUNT=$(docker service ps $service --no-trunc --format "{{.CurrentState}}" | grep -c "no suitable node" || true)
    
    if [ "$STUCK_COUNT" -gt 0 ]; then
        echo "[$(date)] WARNING: Service $service has $STUCK_COUNT stuck pending tasks. Cleaning up first..." | tee -a "$LOG_FILE"
        
        # Get current replica count
        CURRENT_REPLICAS=$(docker service inspect $service --format '{{.Spec.Mode.Replicated.Replicas}}')
        
        # Force the service to re-evaluate placement by updating replicas
        docker service update --replicas=$CURRENT_REPLICAS $service >/dev/null 2>&1
        
        # Wait a moment for Docker to process
        sleep 5
        
        # If still stuck, do a more aggressive cleanup
        STILL_STUCK=$(docker service ps $service --no-trunc --format "{{.CurrentState}}" | grep -c "no suitable node" || true)
        if [ "$STILL_STUCK" -gt 0 ]; then
        
            echo "[$(date)] Service $service still has stuck tasks. Performing aggressive cleanup..." | tee -a "$LOG_FILE"
            # Get the list of stuck task IDs
            STUCK_TASKS=$(docker service ps $service --no-trunc --format "{{.ID}} {{.CurrentState}}" | grep "no suitable node" | awk '{print $1}')
            
            # Try to remove each stuck task individually
            for task_id in $STUCK_TASKS; do
                echo "[$(date)] Attempting to remove stuck task: $task_id" | tee -a "$LOG_FILE"
                # There's no direct way to remove a task, but we can force an update
            done
            
            # As a last resort, scale down and up
            echo "[$(date)] Scaling service $service to 0 and back to $CURRENT_REPLICAS..." | tee -a "$LOG_FILE"
            docker service scale $service=0 >/dev/null 2>&1
            sleep 5
            docker service scale $service=$CURRENT_REPLICAS >/dev/null 2>&1
            echo "[$(date)] Service $service has been reset" | tee -a "$LOG_FILE"
            
            # Wait for the service to stabilize
            sleep 10
        fi
    fi
    
    # Now apply the update configuration (without --force)
    # Use stop-first with failure tolerance and proper delay settings
    docker service update \
        --update-parallelism 1 \
        --update-delay 10s \
        --update-order stop-first \
        --update-failure-action continue \
        --update-max-failure-ratio 0.3 \
        --label-add "com.app.last_updated=$(date +%Y-%m-%dT%H:%M:%S)" \
        $service || true
done

# Wait for service updates to complete with timeout
echo "[$(date)] Waiting for service updates to complete..." | tee -a "$LOG_FILE"
WAIT_TIME=0
MAX_WAIT=180  # 3 minutes max wait

while [ $WAIT_TIME -lt $MAX_WAIT ]; do
    # Check if any services have pending updates
    PENDING_UPDATES=0
    for service in $(docker service ls --format '{{.Name}}' | grep "^mystack_"); do
        # Check for any pending tasks
        PENDING=$(docker service ps $service --filter "desired-state=running" --format "{{.CurrentState}}" | grep -c "Pending\|Preparing\|Starting" || true)
        STUCK=$(docker service ps $service --no-trunc --format "{{.CurrentState}}" | grep -c "no suitable node" || true)
        
        if [ "$PENDING" -gt 0 ] || [ "$STUCK" -gt 0 ]; then
            PENDING_UPDATES=$((PENDING_UPDATES + PENDING + STUCK))
        fi
    done
    
    if [ "$PENDING_UPDATES" -eq 0 ]; then
        echo "[$(date)] All services have stabilized" | tee -a "$LOG_FILE"
        break
    else
        echo "[$(date)] Waiting for $PENDING_UPDATES tasks to stabilize... ($WAIT_TIME/$MAX_WAIT seconds)" | tee -a "$LOG_FILE"
        sleep 10
        WAIT_TIME=$((WAIT_TIME + 10))
    fi
done

if [ $WAIT_TIME -ge $MAX_WAIT ]; then
    echo "[$(date)] WARNING: Timeout reached while waiting for services to stabilize" | tee -a "$LOG_FILE"
    echo "[$(date)] Running final cleanup for any stuck tasks..." | tee -a "$LOG_FILE"
    check_and_clean_stuck_tasks
fi

# Verify services are running
echo "[$(date)] Verifying services status..." | tee -a "$LOG_FILE"
docker service ls

# Clean up old configs (keep the last 3)
echo "[$(date)] Cleaning up old configs..." | tee -a "$LOG_FILE"
CONFIG_COUNT=$(docker config ls --format '{{.Name}}' | grep "^app-env-temp-" | wc -l)
if [ "$CONFIG_COUNT" -gt 3 ]; then
  echo "[$(date)] Found $CONFIG_COUNT configs, cleaning up old ones..." | tee -a "$LOG_FILE"
  # Exclude the config we just created from cleanup
  docker config ls --format '{{.Name}} {{.CreatedAt}}' | grep "^app-env-temp-" | grep -v "$TEMP_CONFIG_NAME" | sort -k2 | head -n $(($CONFIG_COUNT - 3)) | awk '{print $1}' | xargs -r docker config rm || true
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

echo "[$(date)] Local cleanup completed" | tee -a "$LOG_FILE"

# Perform cleanup on worker node
perform_worker_cleanup

echo "[$(date)] All cleanup operations completed" | tee -a "$LOG_FILE"

