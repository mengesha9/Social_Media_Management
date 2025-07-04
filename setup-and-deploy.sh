#!/usr/bin/env bash
set -e

echo "🚀 Starting setup and deployment..."

# Function to check if user is in docker group
check_docker_group() {
    if groups | grep -q '\bdocker\b'; then
        return 0
    else
        return 1
    fi
}

# Function to detect if running in a containerized environment
detect_container_environment() {
    if [ -f /.dockerenv ] || [ -f /proc/1/cgroup ] && grep -q docker /proc/1/cgroup; then
        return 0
    elif [ -n "${KUBERNETES_SERVICE_HOST}" ] || [ -n "${PODMAN_CGROUP}" ]; then
        return 0
    else
        return 1
    fi
}

# Function to ensure proper permissions
setup_permissions() {
    echo "📝 Setting up permissions..."
    
    # Ensure temp directories have proper permissions
    sudo mkdir -p /tmp
    sudo chmod 1777 /tmp
    
    # Ensure current user owns their home directory
    sudo chown -R "$(id -un):$(id -gn)" "$HOME"
    
    # Create and set permissions for working directories
    mkdir -p "$PWD/agent-api"
    mkdir -p "$PWD/express-api" 
    mkdir -p "$PWD/Frontend"
    mkdir -p "$PWD/eliza-v2"
    mkdir -p "$PWD/supabase"
    
    # Ensure current user owns the project directory
    sudo chown -R "$(id -un):$(id -gn)" "$PWD"
}

# 1) Install Docker & Node.js tooling
echo "📦 Installing system dependencies..."
sudo apt-get update
sudo apt-get install -y \
  apt-transport-https ca-certificates curl gnupg lsb-release \
  nodejs npm

# Add Docker's GPG key & repo
curl -fsSL https://download.docker.com/linux/ubuntu/gpg \
  | sudo gpg --dearmor -o /usr/share/keyrings/docker-archive-keyring.gpg
echo \
  "deb [arch=amd64 signed-by=/usr/share/keyrings/docker-archive-keyring.gpg] \
   https://download.docker.com/linux/ubuntu $(lsb_release -cs) stable" \
  | sudo tee /etc/apt/sources.list.d/docker.list > /dev/null

sudo apt-get update
sudo apt-get install -y \
  docker-ce docker-ce-cli containerd.io docker-compose-plugin

# 1a) Configure Docker for optimal performance
echo "🐳 Configuring Docker..."
sudo mkdir -p /etc/docker

# Write daemon.json configuration (auto-detect cgroup driver for compatibility)
cat << 'EOF' | sudo tee /etc/docker/daemon.json >/dev/null
{
  "log-driver": "json-file",
  "log-opts": {
    "max-size": "10m",
    "max-file": "3"
  },
  "storage-driver": "overlay2"
}
EOF

# Reload/restart Docker if possible
if command -v systemctl >/dev/null 2>&1 && systemctl is-active docker >/dev/null 2>&1; then
  sudo systemctl daemon-reload
  sudo systemctl restart docker
elif command -v service >/dev/null 2>&1; then
  sudo service docker restart || true
else
  echo "⚠️  Could not auto-restart Docker—please restart it manually."
fi

# Add current user to docker group if not already added
if ! check_docker_group; then
    echo "👤 Adding user to docker group..."
    sudo usermod -aG docker "$(id -un)"
    echo "⚠️  Docker group membership added. You may need to log out and back in for this to take effect."
fi

# Setup permissions
setup_permissions

# Wait for Docker to be ready
echo "⏳ Waiting for Docker to be ready..."
DOCKER_CMD="docker"

# Check if we're in a containerized environment
if detect_container_environment; then
    echo "🔍 Detected containerized environment"
    # In containerized environments, Docker might need special handling
    if ! timeout 60 bash -c 'until docker ps >/dev/null 2>&1; do sleep 2; done'; then
        echo "❌ Docker is not responding. This might be due to Docker-in-Docker limitations."
        echo "🔧 Trying alternative Docker configurations..."
        
        # Try with sudo as fallback
        if sudo docker ps >/dev/null 2>&1; then
            echo "🔐 Using sudo for Docker commands..."
            DOCKER_CMD="sudo docker"
        else
            echo "⚠️  Docker not available. Please ensure Docker daemon is running."
            echo "💡 In containerized environments, you may need to:"
            echo "   - Mount the Docker socket: -v /var/run/docker.sock:/var/run/docker.sock"
            echo "   - Use a Docker-in-Docker setup"
            echo "   - Run in privileged mode"
        fi
    fi
else
    # Standard Docker setup
    timeout 30 bash -c 'until docker ps >/dev/null 2>&1; do sleep 1; done' || {
        echo "❌ Docker is not responding. Trying with sudo..."
        DOCKER_CMD="sudo docker"
    }

    # If docker command fails, use sudo
    if ! docker ps >/dev/null 2>&1; then
        echo "🔐 Using sudo for Docker commands due to permission issues..."
        DOCKER_CMD="sudo docker"
    fi
fi

# 2) Install Bun & pnpm
echo "📦 Installing Bun & pnpm..."
curl -fsSL https://bun.sh/install | bash
export PATH="$HOME/.bun/bin:$PATH"
sudo npm install -g pnpm

# 2a) Supabase CLI is now available via npx (no installation needed)
echo "✅ Supabase CLI will be used via 'npx supabase'"

# 3) Write our four .env files
echo "📝 Creating environment files..."

## agent-api
cat > agent-api/.env << 'EOF'
DB_HOST=localhost
DB_PORT=5432
DB_USER=postgres
DB_PASSWORD=postgres
DB_NAME=squib
SUPABASE_JWT_SECRET=super-secret-jwt-token-with-at-least-32-characters-long
ELIZA_SECRET=TklwbyR4bLtB2apUSJ4CYCHGb9XXq0gzFDtLHYj8Un8=
SCRAPER_SECRET=YHJscD0Kqj4PLNWqg74Ri1YyjVdC7CtXcNDPDfhzd84=
ENCRYPTION_KEY=8f19509ce2fa9507038b463f36de8962
DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:54322/postgres?sslmode=disable
PORT=8080
ENV=development
OPENAI_API_KEY=your_openai_api_key
ANTHROPIC_API_KEY=your_anthropic_api_key
TWITTER_API_KEY=your_twitter_api_key
TWITTER_API_SECRET=your_twitter_api_secret
TWITTER_ACCESS_TOKEN=your_twitter_access_token
TWITTER_ACCESS_TOKEN_SECRET=your_twitter_access_token_secret
STRIPE_SK=sk_test_51PsPm1FfI2kt71w5fgp2adR5pdfyWELo3LsOH252nTEqihQr5mDgM1okK6ba8Tp04vvuz5e3csBV41SI0Opq2PKS00qrmNhwJ5
STRIPE_HOURLY_METER=mtr_test_61Ryg9YXv6gcI4BIX41FfI2kt71w5UQq
STRIPE_ENDPOINT_SECRET=whsec_82d84b3fad8b3e6db4189e779e2b357cbfa79265212e92c7f9349695d5ad9213
EXPRESS_SECRET=YHJscD0Kqj4PLNWqg74Ri1YyjVdC7CtXcNDPDfhzd84=
EOF

## express-api
cat > express-api/.env << 'EOF'
API_KEY=a2R0PU96WkM1cVhrZER6ZEE4aGtwMWNXUzNRdTJrUnNZOTZvSGFoMkhzcmo7dHdpZD11JTNEMTQ2OTg5MDY2MzM4NjkxNDgxOTtjdDA9YWJmMWQwNmFhNzQ1MWE5YjMzOTI2MzUxZDI2MGZkNWJjYmU4ODdhYjIwNGRmODg4NWFkZmU2MTVhOGU0NDc2MjE4N2Q3OTYyYzY0ZTcwYmFkMmM2NGE3ZDFkNTVlZGVjZWI4ZGM2MWFhOGYxNDI4NzY5ZjNmOTZhNzUwOGUxZjBjYzdmZDIxNTIyZGY2NDNjMGU2YjU4OWNiMjI4YjQxYzhmMDthdXRoX3Rva2VuPTdkZTQ1NjMyZDMxMzRjMDQ0NDNjZmIyMjM5N2E3NjliNjNjYzJiYjM7
DB_HOST=localhost
DB_PORT=5432
DB_USER=postgres
DB_PASSWORD=postgres
DB_NAME=squib
SUPABASE_JWT_SECRET=super-secret-jwt-token-with-at-least-32-characters-long
ELIZA_SECRET=TklwbyR4bLtB2apUSJ4CYCHGb9XXq0gzFDtLHYj8Un8=
SCRAPER_SECRET=YHJscD0Kqj4PLNWqg74Ri1YyjVdC7CtXcNDPDfhzd84=
ENCRYPTION_KEY=8f19509ce2fa9507038b463f36de8962
DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:54322/postgres?sslmode=disable
PORT=8080
ENV=development
OPENAI_API_KEY=your_openai_api_key
ANTHROPIC_API_KEY=your_anthropic_api_key
TWITTER_API_KEY=your_twitter_api_key
TWITTER_API_SECRET=your_twitter_api_secret
TWITTER_ACCESS_TOKEN=your_twitter_access_token
TWITTER_ACCESS_TOKEN_SECRET=your_twitter_access_token_secret
STRIPE_SK=sk_test_51PsPm1FfI2kt71w5fgp2adR5pdfyWELo3LsOH252nTEqihQr5mDgM1okK6ba8Tp04vvuz5e3csBV41SI0Opq2PKS00qrmNhwJ5
STRIPE_HOURLY_METER=mtr_test_61Ryg9YXv6gcI4BIX41FfI2kt71w5UQq
STRIPE_ENDPOINT_SECRET=whsec_82d84b3fad8b3e6db4189e779e2b357cbfa79265212e92c7f9349695d5ad9213
EXPRESS_SECRET=YHJscD0Kqj4PLNWqg74Ri1YyjVdC7CtXcNDPDfhzd84=
EOF

## Frontend
cat > Frontend/.env << 'EOF'
DB_HOST=localhost
DB_PORT=5432
DB_USER=postgres
DB_PASSWORD=postgres
DB_NAME=squib
SUPABASE_JWT_SECRET=super-secret-jwt-token-with-at-least-32-characters-long
ELIZA_SECRET=TklwbyR4bLtB2apUSJ4CYCHGb9XXq0gzFDtLHYj8Un8=
SCRAPER_SECRET=YHJscD0Kqj4PLNWqg74Ri1YyjVdC7CtXcNDPDfhzd84=
ENCRYPTION_KEY=8f19509ce2fa9507038b463f36de8962
DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:54322/postgres?sslmode=disable
NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZS1kZW1vIiwicm9sZSI6ImFub24iLCJleHAiOjE5ODM4MTI5OTZ9.CRXP1A7WOeoJeXxjNni43kdQwgnWNReilDMblYTn_I0
NEXT_PUBLIC_GO_API_URL=http://localhost:8080
NEXT_PUBLIC_APP_URL=http://localhost:3001
PORT=8080
ENV=development
SENDGRID_API_KEY=SG.veWIE4D0STqUkP-q8gpuYw...
SENDGRID_FROM_EMAIL=matt@heysquib.com
OPENAI_API_KEY=your_openai_api_key
ANTHROPIC_API_KEY=your_anthropic_api_key
TWITTER_API_KEY=your_twitter_api_key
TWITTER_API_SECRET=your_twitter_api_secret
TWITTER_ACCESS_TOKEN=your_twitter_access_token
TWITTER_ACCESS_TOKEN_SECRET=your_twitter_access_token_secret
TOGETHER_API_KEY=b5b7f0eed48ba96badda30bfd438b870020bdf0cae5dc048514890a7507f29b1
EOF

## eliza-v2
cat > eliza-v2/.env << 'EOF'
LOG_LEVEL=info
OPENAI_API_KEY=sk-proj-fHArK2aKfpsb8gXK5en...
DATABASE_URL=postgres://postgres:MizBIOUmVyy1tfnf@db.zpesevpjixnqfvugqhyk.supabase.co:6543/postgres
ENCRYPTION_KEY=8f19509ce2fa9507038b463f36de8962
ELIZA_ANTHROPIC_KEY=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
ELIZA_TOGETHER_KEY=tgp_v1_OdOGzwT2InMJsZZ_rEzM6dTuUz5sZ2MdpUNJA2SsYoA
INSTRUMENTATION_ENABLED=false
EOF

# 4) Validate Docker setup before building
echo "🔍 Validating Docker setup..."
if ! $DOCKER_CMD version >/dev/null 2>&1; then
    echo "❌ Docker is not working properly. Please check Docker installation."
    exit 1
fi

echo "✅ Docker validation successful"
$DOCKER_CMD version --format "{{.Server.Version}}" | sed 's/^/   Docker version: /'

# 5) Build & start services
echo "🔨 Building and starting services..."

# Check if we need to create docker-compose file or use existing compose.yaml
if [ -f "agent-api/compose.yaml" ]; then
    echo "📋 Using existing compose.yaml file..."
    cd agent-api
    
    echo "🏗️  Building services..."
    if ! $DOCKER_CMD compose -f compose.yaml build manager express-api eliza-v2; then
        echo "❌ Failed to build services. Trying without cache..."
        $DOCKER_CMD compose -f compose.yaml build --no-cache manager express-api eliza-v2
    fi
    
    echo "🚀 Starting services..."
    $DOCKER_CMD compose -f compose.yaml up -d
    
    cd ..
else
    echo "⚠️  No compose.yaml found in agent-api directory. Skipping Docker services."
fi

# 6) Start Supabase
echo "🗄️  Starting Supabase..."
cd supabase || {
    echo "❌ Supabase directory not found. Creating it..."
    mkdir -p supabase
    cd supabase
    npx supabase init
}

# Set proper permissions for supabase directory
sudo chown -R "$(id -un):$(id -gn)" .

# Try to start supabase with better error handling
echo "🔄 Attempting to start Supabase..."
if ! npx supabase start; then
    echo "❌ Supabase start failed. Trying alternative approaches..."
    
    # Check if Docker is working with our configured command
    if ! $DOCKER_CMD ps >/dev/null 2>&1; then
        echo "⚠️  Docker is not accessible. Supabase requires Docker to run."
        echo "💡 Please ensure Docker daemon is running and accessible."
        
        if detect_container_environment; then
            echo "🔍 Running in containerized environment - Docker socket may not be mounted"
            echo "   Try mounting Docker socket: -v /var/run/docker.sock:/var/run/docker.sock"
        fi
    else
        # Try with explicit Docker host
        echo "🔧 Trying with explicit Docker configuration..."
        export DOCKER_HOST=unix:///var/run/docker.sock
        
        # Retry with different approaches
        for attempt in 1 2 3; do
            echo "🔄 Attempt $attempt/3..."
            if npx supabase start; then
                echo "✅ Supabase started successfully on attempt $attempt"
                break
            elif [ $attempt -eq 3 ]; then
                echo "❌ All Supabase start attempts failed"
                echo "🛠️  Manual troubleshooting steps:"
                echo "   1. Check Docker is running: $DOCKER_CMD ps"
                echo "   2. Try manually: cd supabase && npx supabase start"
                echo "   3. Check Supabase logs: npx supabase logs"
            else
                echo "⏳ Waiting 5 seconds before retry..."
                sleep 5
            fi
        done
    fi
fi

cd ..

# 7) Install dependencies and build
echo "📦 Installing workspace dependencies..."
pnpm install

# Build packages/db first
if [ -d "packages/db" ]; then
    echo "🏗️  Building packages/db..."
    cd packages/db && pnpm run build
    cd ../..
fi

# Install Frontend dependencies
if [ -d "Frontend" ]; then
    echo "📦 Installing Frontend dependencies..."
    cd Frontend && pnpm install
    cd ..
fi

# Build eliza-v2
if [ -d "eliza-v2" ]; then
    echo "🏗️  Building eliza-v2..."
    cd eliza-v2 && bun install && bun run build 
    cd ..
fi

echo "✅ Setup complete!"
echo ""
echo "🔗 Service URLs:"
echo "  - Supabase Studio: http://127.0.0.1:54323"
echo "  - Supabase API: http://127.0.0.1:54321"
echo "  - Database: postgresql://postgres:postgres@127.0.0.1:54322/postgres"
echo ""
echo "📝 Next steps:"
echo "  1. Check that all services are running: docker ps"
echo "  2. Visit Supabase Studio to verify database setup"
echo "  3. Start your application services as needed" 