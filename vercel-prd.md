# Vercel Environment Sync & Zero-Downtime Deployment Pipeline

## 1. Objective

Automate the synchronization of Vercel environment variables to staging and production servers, integrate changes with Docker containers, and ensure zero downtime via a fallback proxy container. This system will support both development and production environments and update automatically via GitHub workflows.

## 2. Environment Key Management

### 2.1 Vercel Environment Configuration

- **Project Details:**
  - Project ID: `prj_KcGrqsqzCtJNAVR2qKx2Gup212qf`
  - Team ID: `team_v0dPw7tPjfWU9pjHzmWgRtnK`

- **Environment Scopes:**
  - **Development:** All `NEXT_PUBLIC_*`, test credentials, local endpoints
  - **Production:** All production secrets and API keys

- **Requirements:**
  - Variable names must match between `.env` files and Vercel to allow clean overwriting
  - All environment variables must be properly categorized in their respective scopes

## 3. `pull-env.sh` Script Specification

### 3.1 Core Responsibilities

- Pull `.env` file from Vercel for the specified environment
- Compare new `.env` against the existing one using checksums
- If different:
  1. Build and launch fallback container to avoid downtime
  2. Replace current `.env`
  3. Restart Docker containers
  4. Stop fallback once new containers pass health checks

### 3.2 Script Inputs

- `.env` file containing:
  - `VERCEL_TOKEN`
  - `PROJECT_ID`
  - `TEAM_ID`
- Command-line argument: `development` or `production`

### 3.3 Logic Flow

```bash
fetch_env_from_vercel() → .env.temp

if ! cmp -s .env .env.temp; then
  backup_current_image()
  launch_proxy_fallback()
  mv .env.temp .env
  docker-compose down && docker-compose up -d
  stop_proxy_fallback()
fi
```

### 3.4 Script Outputs

- New `.env` written if keys differ
- Docker stack restarted with updated environment variables
- Detailed logs written to `sync.log`

## 4. Docker Compose Refactoring

### 4.1 Environment Variable Integration

- Update all services in both `compose.dev.yaml` and `compose.prod.yaml`:
  - Replace all hardcoded credentials and tokens with environment variables
  - Use consistent format:

```yaml
env_file:
  - .env
environment:
  - VAR_A
  - VAR_B
```

- Apply this pattern to all services:
  - `manager`
  - `scrapper`
  - `eliza`
  - `twitter-scraper`
  - etc.

### 4.2 Fallback Proxy Container

- Add lightweight fallback service to both compose files:

```yaml
fallback:
  image: nginx:alpine
  volumes:
    - ./proxy:/usr/share/nginx/html:ro
  ports:
    - "80:80"
  networks:
    - backend
```

- This container will only be active during the environment sync process to minimize user disruption
- Can use Nginx serving `/public/maintenance.html` or a static Go binary

## 5. GitHub Workflow Integration

### 5.1 Script Placement

- Development: `scripts/dev/pull-env.sh`
- Production: `scripts/prod/pull-env.sh`

### 5.2 Workflow Configuration

#### Staging Workflow

```yaml
- name: Sync env and restart containers
  run: |
    scp ./scripts/dev/pull-env.sh ${{ secrets.SSH_USERNAME }}@${{ secrets.SSH_HOST }}:~/app/pull-env.sh
    ssh ${{ secrets.SSH_USERNAME }}@${{ secrets.SSH_HOST }} "
      cd ~/app && chmod +x pull-env.sh && ./pull-env.sh development
    "
```

#### Production Workflow

```yaml
- name: Sync env and restart containers
  run: |
    scp ./scripts/prod/pull-env.sh adminuser@api.heysquib.com:~/app/pull-env.sh
    ssh adminuser@api.heysquib.com "
      cd ~/app && chmod +x pull-env.sh && ./pull-env.sh production
    "
```

## 6. Logging and Safety Measures

### 6.1 Versioning and Logs

- Backup files:
  - `.env.previous`
  - `.env.current`
- Logging to `~/app/env-sync.log`:
  - Timestamp
  - Environment
  - Change detection status
  - Restart success/failure

### 6.2 Recovery Procedures

- On failure:
  - Restore `.env.previous`
  - Roll back to prior Docker image if new configuration fails health checks

## 7. Acceptance Criteria

- [  ] Environment variables for both environments are fully synced to Vercel
- [  ] `pull-env.sh` script successfully fetches and applies changes
- [  ] Script launches fallback container to prevent downtime
- [  ] Docker Compose files exclusively use environment variables from `.env`
- [  ] GitHub workflows correctly invoke the sync script during deployment
- [  ] Fallback container properly serves users during container restarts
- [  ] Comprehensive logging, recovery, and versioning mechanisms are in place

