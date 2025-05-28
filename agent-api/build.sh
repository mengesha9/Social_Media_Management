set -e

export DOCKER_BUILDKIT=1
export COMPOSE_DOCKER_CLI_BUILD=1
export BUILDKIT_PROGRESS=plain
export COMPOSE_IGNORE_PULL=1

CLEAN_BUILD=false
ELIZA_ONLY=false
ELIZA_V2_ONLY=false
NO_ELIZA_V2=false
MANAGER_ONLY=false
EXPRESS_API_ONLY=false
SHOW_HELP=false
NO_CACHE=false
FULL_CLEAN=false
DEV_MODE=false

for arg in "$@"; do
  case "$arg" in
    --clean|-c)
      CLEAN_BUILD=true
      ;;
    --eliza-only|-e)
      ELIZA_ONLY=true
      ;;
    --eliza-v2-only|-v)
      ELIZA_V2_ONLY=true
      ;;
    --manager-only|-m)
      MANAGER_ONLY=true
      ;;
    --express-api-only|-a)
      EXPRESS_API_ONLY=true
      ;;
    --no-eliza-v2|-ne)
      NO_ELIZA_V2=true
      ;;
    --no-cache|-n)
      NO_CACHE=true
      ;;
    --full-clean|-f)
      FULL_CLEAN=true
      ;;
    --dev|-d)
      DEV_MODE=true
      ;;
    --help|-h)
      SHOW_HELP=true
      ;;
  esac
done

if [ "$SHOW_HELP" = true ]; then
  echo "Usage: $0 [options]"
  echo "Options:"
  echo "  --clean, -c        Perform a clean build by removing existing images and cache"
  echo "  --eliza-only, -e   Build only the Eliza service for troubleshooting"
  echo "  --eliza-v2-only, -v   Build only the Eliza v2 service for troubleshooting"
  echo "  --manager-only, -m   Build only the manager service for troubleshooting"
  echo "  --express-api-only, -a   Build only the express-api service for troubleshooting"
  echo "  --no-eliza-v2, -ne   Build without the Eliza v2 service"
  echo "  --no-cache, -n     Build without using Docker cache"
  echo "  --full-clean, -f   Nuclear option: Stop everything, remove volumes, prune system, and rebuild"
  echo "  --dev, -d          Build using the development configuration (compose.dev.yaml)"
  echo "  --help, -h         Show this help message"
  exit 0
fi

COMPOSE_FILE="compose.yaml"
if [ "$DEV_MODE" = true ]; then
  COMPOSE_FILE="compose.dev.yaml"
  echo "Using development configuration file: $COMPOSE_FILE"
fi

if [ ! -f .env ]; then
  echo "Creating default .env file"
  touch .env
fi

if [ "$FULL_CLEAN" = true ]; then
  echo "🧨 PERFORMING FULL CLEAN - THIS WILL REMOVE ALL DOCKER DATA 🧨"
  echo "Stopping all containers..."
  docker compose -f $COMPOSE_FILE down -v
  
  echo "Removing all project images..."
  if [ "$DEV_MODE" = true ]; then
    docker image rm magacek/staging-eliza:latest magacek/staging-squib:latest magacek/staging-vector:latest magacek/staging-scrapper:latest magacek/staging-twitter-scraper:latest 2>/dev/null || true
  else
    docker image rm magacek/eliza:latest magacek/squib:latest magacek/vector:latest magacek/scrapper:latest magacek/twitter-scraper:latest 2>/dev/null || true
  fi
  
  echo "Removing all project volumes..."
  docker volume rm postgres17_data_squib redis_data_squib pnpm-store-cache 2>/dev/null || true
  
  echo "Pruning Docker system..."
  docker system prune -f
  
  echo "Pruning build cache..."
  docker builder prune -f
  
  echo "🧹 Clean complete! Ready for fresh build."
  CLEAN_BUILD=true
  NO_CACHE=true
fi

if [ "$CLEAN_BUILD" = true ]; then
  echo "Performing clean build - removing existing images..."
  docker compose -f $COMPOSE_FILE down
  
  if [ "$ELIZA_ONLY" = true ]; then
    if [ "$DEV_MODE" = true ]; then
      docker image rm magacek/staging-eliza:latest 2>/dev/null || true
    else
      docker image rm magacek/eliza:latest 2>/dev/null || true
    fi
  else
    if [ "$DEV_MODE" = true ]; then
      docker image rm magacek/staging-eliza:latest magacek/staging-squib:latest magacek/staging-vector:latest magacek/staging-scrapper:latest magacek/staging-twitter-scraper:latest 2>/dev/null || true
    else
      docker image rm magacek/eliza:latest magacek/squib:latest magacek/vector:latest magacek/scrapper:latest magacek/twitter-scraper:latest 2>/dev/null || true
    fi
  fi
  
  echo "Pruning Docker build cache..."
  docker builder prune -f
fi

BUILD_OPTS=""
if [ "$NO_CACHE" = true ]; then
  BUILD_OPTS="--no-cache"
fi

if [ "$ELIZA_ONLY" = true ]; then
  echo "Building only Eliza service..."
  docker compose -f $COMPOSE_FILE build $BUILD_OPTS eliza
  echo "Eliza build completed. Check for any errors above."
  exit 0
fi

if [ "$MANAGER_ONLY" = true ]; then
  echo "Building only manager service..."
  docker compose -f $COMPOSE_FILE build $BUILD_OPTS manager
  echo "Manager build completed. Check for any errors above."
  exit 0
fi

if [ "$EXPRESS_API_ONLY" = true ]; then
  echo "Building only express-api service..."
  docker compose -f $COMPOSE_FILE build $BUILD_OPTS express-api
  echo "Express-api build completed. Check for any errors above."
  exit 0
fi

if [ "$ELIZA_V2_ONLY" = true ]; then
  echo "Building eliza-v2 service..."
  docker compose -f $COMPOSE_FILE build $BUILD_OPTS eliza-v2
  echo "Eliza-v2 build completed. Check for any errors above."
  exit 0
fi


# echo "Building base services in parallel..."
# docker compose -f $COMPOSE_FILE build $BUILD_OPTS --parallel db redis vector

# remove this later below
# echo "Building db service..."
# docker compose -f $COMPOSE_FILE build $BUILD_OPTS db
# end remove

echo "Building manager service..."
docker compose -f $COMPOSE_FILE build $BUILD_OPTS manager

echo "Building express-api service..."
docker compose -f $COMPOSE_FILE build $BUILD_OPTS express-api

# echo "Building scrapper service..."
# docker compose -f $COMPOSE_FILE build $BUILD_OPTS scrapper

# echo "Building twitter-scraper service..."
# docker compose -f $COMPOSE_FILE build $BUILD_OPTS twitter-scraper

# echo "Building eliza service..."
# docker compose -f $COMPOSE_FILE build $BUILD_OPTS eliza

if [ "$NO_ELIZA_V2" = false ]; then
  echo "Building eliza-v2 service..."
  docker compose -f $COMPOSE_FILE build $BUILD_OPTS eliza-v2
fi

echo "Build completed successfully!"
if [ "$DEV_MODE" = true ]; then
  echo "To start the development services, run: docker compose -f compose.dev.yaml up"
  echo "For a clean dev build next time, use: ./build.sh --dev --clean"
else
  echo "To start the services, run: docker compose up"
  echo "For a clean build next time, use: ./build.sh --clean"
fi
echo "For a complete reset, use: ./build.sh --full-clean"
echo "To build without cache, use: ./build.sh --no-cache"
echo "To troubleshoot Eliza service only, use: ./build.sh --eliza-only"
echo "To build for development, use: ./build.sh --dev" 