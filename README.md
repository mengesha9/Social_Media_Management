# Squib Setup Guide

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

<img width="217" alt="Screenshot 2025-02-14 at 10 56 19 PM" src="https://github.com/user-attachments/assets/6225c09c-f743-4b99-b577-4832498a6f6b" />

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

<img width="217" alt="Screenshot 2025-02-14 at 10 56 19 PM" src="https://github.com/user-attachments/assets/6225c09c-f743-4b99-b577-4832498a6f6b" />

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

<img width="945" alt="Screenshot 2025-02-14 at 10 57 08 PM" src="https://github.com/user-attachments/assets/5d4529e2-9d47-4e7e-b7e4-612342c4b072" />

### 3. Docker Setup

```bash
# Navigate to agent-api directory
cd ../agent-api

# Clean up existing Docker resources
docker compose down -v
```

# Clean Docker (via Docker Desktop)

# 1. Open Docker Desktop

<img width="1464" alt="Screenshot 2025-02-14 at 10 57 33 PM" src="https://github.com/user-attachments/assets/85ff0e6d-bb52-4491-af62-f4686cf531f1" />

# 2. Remove all Squib-related:

# - Images

<img width="1160" alt="Screenshot 2025-02-14 at 10 58 30 PM" src="https://github.com/user-attachments/assets/e0dc21bf-6cfc-4b67-a28c-43f4216fd1b6" />

# - Builds

<img width="1164" alt="Screenshot 2025-02-14 at 10 58 11 PM" src="https://github.com/user-attachments/assets/76337eb4-27ff-4400-a6df-fc43040aa6b3" />

# - Volumes

<img width="1168" alt="Screenshot 2025-02-14 at 10 57 57 PM" src="https://github.com/user-attachments/assets/5338caa4-f1c8-4aed-83ca-8f148a3aab43" />

```bash
# Build and start services
BUILD_TARGET=dev DOCKER_BUILDKIT=1 docker compose build --parallel && docker compose up
<img width="1016" alt="Screenshot 2025-02-14 at 10 59 08 PM" src="https://github.com/user-attachments/assets/8662fdf7-5598-4f90-94f8-c92173fa328a" />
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

## 🏗️ Architecture

```
squib/
├── agent-api/     # Go-based API service
├── eliza/        # AI agent runtime
└── Frontend/     # Next.js frontend application
```

## 🛠️ Tech Stack

- **Frontend**: Next.js, TypeScript, TailwindCSS
- **Backend**: Go, FastAPI
- **AI Runtime**: Eliza
- **Database**: Supabase

## 🔗 Quick Links

- [Documentation](./docs)
- [Contributing Guide](./CONTRIBUTING.md)
- [Development Setup](./docs/development.md)

## 📊 Monitoring & Logs

### Better Stack

The project uses Better Stack for monitoring and log aggregation:

- [Dashboard](https://telemetry.betterstack.com/team/347391/dashboards/439968?rf=now-3h&rt=now) - View metrics and system performance
- [Live Logs](https://telemetry.betterstack.com/team/347391/tail) - Monitor real-time application logs

> Note: You'll need to request access to view Better Stack dashboards. Contact @matt or @dom for access.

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
     <img width="1013" alt="Screenshot 2025-02-14 at 10 59 45 PM" src="https://github.com/user-attachments/assets/22fb4fa6-ae60-4f2e-871d-2d481d1e1c5c" />
   - Restart agent-api container in Docker Desktop
     <img width="1187" alt="Screenshot 2025-02-14 at 11 00 12 PM" src="https://github.com/user-attachments/assets/83356af9-20ef-49df-a6ea-d7b708101083" />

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
