# Squib Setup Guide

### Prerequisites

```bash
# Install Supabase CLI (macOS)
brew install supabase/tap/supabase

# For other platforms, follow instructions at:
# https://supabase.com/docs/guides/cli/getting-started

# Install pnpm (macOS)
brew install pnpm

# Install pnpm (Windows/Linux/Other platforms)
# Using npm:
npm install -g pnpm

# Using curl for POSIX systems:
# curl -fsSL https://get.pnpm.io/install.sh | sh -

# For other installation methods, visit:
# https://pnpm.io/installation
```

### 1. Environment Setup

#### Frontend Setup

```bash
# Navigate to Frontend directory
cd frontend

# Copy environment file (if exists)
cp .env.example .env
```

Required environment variables for frontend:
```
# Supabase Configuration
NEXT_PUBLIC_SUPABASE_URL=<supabase-project-url>
NEXT_PUBLIC_SUPABASE_ANON_KEY=<supabase-anon-key>

# API Configuration
NEXT_PUBLIC_GO_API_URL=<go-api-url>

# Auth/Security
COOKIE_SECRET=<cookie-secret>

# AI Services
TOGETHER_API_KEY=<together-api-key>

# Stripe Configuration
NEXT_PUBLIC_STRIPE_PK=<stripe-public-key>
NEXT_PUBLIC_HOURLY_PRICE_ID=<stripe-hourly-price-id>
NEXT_PUBLIC_MONTHLY_PRICE_ID=<stripe-monthly-price-id>
NEXT_PUBLIC_ADDITIONAL_AGENT_PRICE_ID=<stripe-additional-agent-price-id>

# Email Services
SENDGRID_API_KEY=<sendgrid-api-key>
```

You'll need to get these values from @matt or @dom.

#### Express API Setup

```bash
# Navigate to express-api directory
cd ../express-api

# Copy environment file (if exists)
cp .env.example .env
```

Required environment variables for express-api:
```
# Database Configuration
DATABASE_URL=<database-url>

# Stripe Configuration
STRIPE_SK=<stripe-secret-key>
HOURLY_PRICE_ID=<stripe-hourly-price-id>
MONTHLY_PRICE_ID=<stripe-monthly-price-id>
ADDITIONAL_AGENT_PRICE_ID=<stripe-additional-agent-price-id>

# Server Configuration
PORT=8081
```

#### Agent API Setup

```bash
# Navigate to agent-api directory
cd ../agent-api

# Copy environment file (if exists)
cp .env.example .env
```

Required environment variables for agent-api:
```
# Database Configuration
DATABASE_URL=<database-url>

# Supabase Configuration
NEXT_PUBLIC_SUPABASE_URL=<supabase-project-url>

# Service Authentication
SERVICE_KEY=<service-key>

# Firebase Configuration (if applicable)
FIREBASE_ADMIN_PROJECT_ID=<firebase-project-id>
FIREBASE_ADMIN_CLIENT_EMAIL=<firebase-client-email>
FIREBASE_ADMIN_PRIVATE_KEY=<firebase-private-key>
CLIENT_CERT_URL=<firebase-cert-url>
```

You'll need to get these values from @matt or @dom.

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
# Install dependencies at the root level
pnpm i

# Navigate to Frontend directory
cd Frontend

# Install dependencies in Frontend
pnpm i

# Navigate to packages/db directory
cd ../packages/db

# Install dependencies and build
pnpm i
pnpm build

# Navigate back to frontend directory
cd ../../Frontend

# Start development server
pnpm dev
```

Visit http://localhost:3001/accounts/sign-in to access the frontend client.

## 🏗️ Architecture

```
squib/
├── agent-api/        # Go-based API service
├── eliza/            # AI agent runtime
├── express-api/      # Express-based API service
├── frontend/         # Next.js frontend application
├── packages/
│   └── db/           # Database schema and utilities
├── scrapper/         # Data scraping utilities
└── twitter-scraper-finetune/ # Twitter data scraping for model fine-tuning
```

## 🛠️ Tech Stack

- **Frontend**: 
  - Next.js 15.3.0
  - React 18
  - TypeScript
  - TailwindCSS 4
  - Radix UI (UI components)
  - Framer Motion (animations)
  - Stripe (payments)

- **Backend**: 
  - Go (agent-api) 
  - Express.js (express-api)
  - Node.js

- **Database**:
  - Supabase
  - PostgreSQL
  - Drizzle ORM

- **AI Runtime**: 
  - Eliza (Node.js based AI agent system)

- **DevOps**:
  - Docker
  - Docker Compose
  - Vercel (deployments)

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
├── agent-api/        # Go-based API service
├── eliza/            # AI agent runtime
├── express-api/      # Express-based API service
├── frontend/         # Next.js frontend application
├── packages/
│   └── db/           # Database schema and utilities
├── scrapper/         # Data scraping utilities
└── twitter-scraper-finetune/ # Twitter data scraping for model fine-tuning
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

# CORS Configuration Fix for Vercel Deployment

## Problem Description

The application deployed to Vercel (`https://squib-git-env-config-squib.vercel.app`) is encountering CORS errors when trying to connect to the backend API at `https://dev.heysquib.com`. The error indicates that the Vercel origin is not allowed by Access-Control-Allow-Origin, despite configurations in both the Go code and Nginx.

## Root Cause Analysis

1. In the Go code (`main.go`), CORS is configured using the gorilla/handlers library with this pattern:

   ```go
   "https://*.vercel.app", // Allow all Vercel preview deployments
   ```

   The wildcard pattern in gorilla/handlers may not properly match all Vercel domains as expected.

2. The Nginx configuration has a regex pattern for Vercel domains:

   ```nginx
   map $http_origin $cors_origin {
       default "";
       "~^https://[^/]+\.vercel\.app$" "$http_origin";
   }
   ```

   While this pattern is correct, the CORS headers might not be properly applied to the response.

## Solution Steps

Since we're using Docker images pulled from DockerHub and don't have direct access to modify the code in the containers, we'll fix this at the Nginx level.

### 1. Update Nginx Configuration

SSH into your Linode server and update the Nginx configuration:

```bash
sudo nano /etc/nginx/sites-available/app
```

Modify the CORS map configuration to explicitly include the Vercel domain:

```nginx
map $http_origin $cors_origin {
    default "";
    "~^https://[^/]+\.vercel\.app$" "$http_origin";
    "https://squib-git-env-config-squib.vercel.app" "$http_origin";  # Add this specific URL
}
```

Additionally, ensure that the CORS headers are properly set for all responses:

```nginx
server {
    server_name api.heysquib.com;

    # Add these headers at the server level
    add_header 'Access-Control-Allow-Origin' $cors_origin always;
    add_header 'Access-Control-Allow-Methods' 'GET, HEAD, POST, PUT, PATCH, DELETE, OPTIONS' always;
    add_header 'Access-Control-Allow-Headers' 'X-User-ID, X-Agent-ID, Content-Type, Authorization, Accept, Origin, Access-Control-Request-Method, Access-Control-Request-Headers, Referer' always;
    add_header 'Access-Control-Allow-Credentials' 'true' always;
    add_header 'Access-Control-Max-Age' '86400' always;
    add_header 'Access-Control-Expose-Headers' 'Content-Length, Content-Type' always;

    location / {
        # Handle preflight requests
        if ($request_method = 'OPTIONS') {
            add_header 'Access-Control-Allow-Origin' $cors_origin always;
            add_header 'Access-Control-Allow-Methods' 'GET, HEAD, POST, PUT, PATCH, DELETE, OPTIONS' always;
            add_header 'Access-Control-Allow-Headers' 'X-User-ID, X-Agent-ID, Content-Type, Authorization, Accept, Origin, Access-Control-Request-Method, Access-Control-Request-Headers, Referer' always;
            add_header 'Access-Control-Allow-Credentials' 'true' always;
            add_header 'Access-Control-Max-Age' '86400' always;
            add_header 'Access-Control-Expose-Headers' 'Content-Length, Content-Type' always;
            return 204;
        }

        # Make sure to disable proxy_hide_header to prevent Nginx from removing CORS headers
        proxy_hide_header Access-Control-Allow-Origin;
        proxy_hide_header Access-Control-Allow-Methods;
        proxy_hide_header Access-Control-Allow-Headers;
        proxy_hide_header Access-Control-Allow-Credentials;
        proxy_hide_header Access-Control-Max-Age;
        proxy_hide_header Access-Control-Expose-Headers;

        proxy_pass http://localhost:8080;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header Origin $http_origin;  # Pass the original Origin header to the backend

        # Increase timeouts for long-running requests
        proxy_connect_timeout 60s;
        proxy_send_timeout 60s;
        proxy_read_timeout 60s;
    }

    # Rest of your server configuration...
}
```

### 2. Test the Configuration

After updating the Nginx configuration, test it for syntax errors:

```bash
sudo nginx -t
```

If the test passes, reload Nginx:

```bash
sudo systemctl reload nginx
```

### 3. Monitor Logs for CORS Issues

Monitor Nginx error logs to see if there are any remaining CORS issues:

```bash
sudo tail -f /var/log/nginx/api.heysquib.error.log
```

### 4. Long-term Fix (for the next deployment)

For a more permanent solution, update the Go code in `main.go` to explicitly include all known Vercel domains. Modify the `originsOk` list:

```go
originsOk := handlers.AllowedOrigins([]string{
    // ... existing origins ...
    "https://squib-git-env-config-squib.vercel.app",  // Add the specific Vercel app URL
    "https://*.vercel.app",                           // Keep the wildcard pattern as well
})
```

Then rebuild and redeploy the Docker image in a future update.

## Verification Steps

After applying the Nginx changes:

1. Check the Nginx configuration syntax:

   ```bash
   sudo nginx -t
   ```

2. Reload Nginx:

   ```bash
   sudo systemctl reload nginx
   ```

3. Test the application from the Vercel domain:

   - Open the browser developer tools (Network tab)
   - Verify that requests to `https://dev.heysquib.com` no longer have CORS errors
   - Check that the response headers include `Access-Control-Allow-Origin: https://squib-git-env-config-squib.vercel.app`

4. Monitor Nginx logs for any errors:
   ```bash
   sudo tail -f /var/log/nginx/api.heysquib.error.log
   sudo tail -f /var/log/nginx/api.heysquib.access.log
   ```

## Additional Notes

- The CORS error specifically affects OPTIONS preflight requests, which are necessary before the actual API calls
- If problems persist, you may need to adjust how the headers are applied in Nginx
- For future deployments, consider updating your CI/CD pipeline to include the specific Vercel domain in the Go application's CORS configuration
