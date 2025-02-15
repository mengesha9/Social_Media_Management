# Squib Setup Guid

### Prerequisites

```bash
# Install Supabase CLI (macOS)
brew install supabase/tap/supabase

# For other platforms, follow instructions at:
# https://supabase.com/docs/guides/cli/getting-started
```

### 1. Environment Setup

#### Frontend Setup

```bash
# Navigate to Frontend directory
cd Frontend

# Copy environment file
cp .env.example .env

# You'll need to get these values from @matt or @dom:
# - NEXT_PUBLIC_API_URL
# - COOKIE_SECRET
# - TOGETHER_API_KEY
# - DATABASE_URL
# - NEXT_PUBLIC_SUPABASE_ANON_KEY
# - NEXT_PUBLIC_SUPABASE_URL
```

#### Agent API Setup

```bash
# Navigate to agent-api directory
cd ../agent-api

# Copy environment file
cp .env.example .env

# Get these values from @matt or @dom:
# - FIREBASE_ADMIN_PROJECT_ID
# - FIREBASE_ADMIN_CLIENT_EMAIL
# - FIREBASE_ADMIN_PRIVATE_KEY
# - CLIENT_CERT_URL
# - DATABASE_URL
# - SERVICE_KEY
# - NEXT_PUBLIC_SUPABASE_URL
```

### 2. Supabase Setup

```bash
# Navigate to Frontend directory
cd ../Frontend
```

```bash
# Login to Supabase
supabase login

# After login, you'll be prompted to visit Supabase website for a code
# Copy and paste the code when prompted

# Link to Squib project
supabase link
# Select "hey squib" project (contact @alec if you don't see it)
# Press Enter for password when prompted

# Start Supabase
supabase start
```

### 3. Docker Setup

```bash
# Navigate to agent-api directory
cd ../agent-api

# Clean up existing Docker resources
docker compose down -v

# Clean Docker (via Docker Desktop)
# 1. Open Docker Desktop
# 2. Remove all Squib-related:
#    - Images
#    - Builds
#    - Volumes

# Build and start services
BUILD_TARGET=dev DOCKER_BUILDKIT=1 docker compose build --parallel && docker compose up
```

> **Note**: Wait for Eliza to complete building. If agent-api times out, restart it in Docker Desktop.

### 4. Frontend Development

```bash
# In a new terminal, navigate to Frontend directory
cd Frontend

# Install dependencies
npm install

# Start development server
npm run dev
```

Visit http://localhost:3001/accounts/sign-in to access the frontend client.

## Directory Structure

```
squib/
├── agent-api/         # Go-based API service
├── eliza/            # AI agent runtime
└── Frontend/         # Next.js frontend application
```

## Troubleshooting

1. If agent-api times out during Eliza build:

   - Wait for Eliza to complete building
   - Restart agent-api container in Docker Desktop

2. If Docker build fails:

   - Ensure all previous Squib containers are removed
   - Clear Docker cache and volumes
   - Retry build with `BUILD_TARGET=dev DOCKER_BUILDKIT=1 docker compose build --parallel`

3. For Supabase access issues:

   - Contact @alec for project access
   - Ensure you're logged in with `supabase login`

4. For missing environment variables:
   - Contact @matt or @dom for the required values
   - Double check all .env files are properly configured

For additional help, contact the development team through Slack.
