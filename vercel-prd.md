 Vercel Env Sync and Zero-Downtime Docker Restart Pipeline

Objective

Automate syncing of Vercel environment variables to staging and production servers, integrate changes with Docker containers, and ensure zero downtime via a fallback proxy container. This system must support both environments and update automatically via GitHub workflows.

⸻

1. Environment Key Management

1.1. Populate Vercel with Dev and Prod Keys
	•	Add all .env keys from both environments to the Vercel project:
	•	Project ID: prj_KcGrqsqzCtJNAVR2qKx2Gup212qf
	•	Team ID: team_v0dPw7tPjfWU9pjHzmWgRtnK
	•	Use the appropriate environment scope:
	•	development: All NEXT_PUBLIC_*, test credentials, local endpoints
	•	production: All production secrets and API keys
	•	Ensure variable names match between .env and Vercel to allow clean overwriting.

⸻

2. pull-env.sh Script Specification

2.1. Responsibilities
	•	Pull .env file from Vercel for the specified environment.
	•	Compare new .env against the existing one using checksums.
	•	If different:
	•	Build and launch fallback container to avoid downtime.
	•	Replace current .env.
	•	Restart Docker containers.
	•	Stop fallback once new containers are healthy.

2.2. Inputs
	•	.env with:
	•	VERCEL_TOKEN
	•	PROJECT_ID
	•	TEAM_ID
	•	Command-line arg: development or production

2.3. Logic Overview

fetch_env_from_vercel() → .env.temp

if ! cmp -s .env .env.temp; then
  backup_current_image()
  launch_proxy_fallback()
  mv .env.temp .env
  docker-compose down && docker-compose up -d
  stop_proxy_fallback()
fi

2.4. Outputs
	•	New .env written if keys differ
	•	Docker stack restarted
	•	Logs written to sync.log

⸻

3. Docker Compose Refactoring

3.1. Replace Hardcoded Values
	•	Update all services in both compose.dev.yaml and compose.prod.yaml:
	•	Replace all hardcoded credentials and tokens with environment variables.
	•	Format:

env_file:
  - .env
environment:
  - VAR_A
  - VAR_B


	•	Apply this to:
	•	manager, scrapper, eliza, twitter-scraper, etc.

3.2. Fallback Proxy Container
	•	Add lightweight fallback service:
	•	Could be nginx serving /public/maintenance.html or static Go binary.
	•	Add to both compose files:

fallback:
  image: nginx:alpine
  volumes:
    - ./proxy:/usr/share/nginx/html:ro
  ports:
    - "80:80"
  networks:
    - backend

	•	Launched only during pull-env.sh to minimize user disruption.

⸻

4. GitHub Workflow Integration

4.1. Placement
	•	scripts/dev/pull-env.sh
	•	scripts/prod/pull-env.sh

4.2. Workflow Changes

Inject into both staging and production workflows:

Staging

- name: Sync env and restart containers
  run: |
    scp ./scripts/dev/pull-env.sh ${{ secrets.SSH_USERNAME }}@${{ secrets.SSH_HOST }}:~/app/pull-env.sh
    ssh ${{ secrets.SSH_USERNAME }}@${{ secrets.SSH_HOST }} "
      cd ~/app && chmod +x pull-env.sh && ./pull-env.sh development
    "

Production

- name: Sync env and restart containers
  run: |
    scp ./scripts/prod/pull-env.sh adminuser@api.heysquib.com:~/app/pull-env.sh
    ssh adminuser@api.heysquib.com "
      cd ~/app && chmod +x pull-env.sh && ./pull-env.sh production
    "



⸻

5. Logging and Safety

5.1. Versioning and Logs
	•	Backup files:
	•	.env.previous
	•	.env.current
	•	Log to ~/app/env-sync.log:
	•	Timestamp
	•	Environment
	•	Whether changes detected
	•	Restart success

5.2. Recovery
	•	On failure:
	•	Restore .env.previous
	•	Bring up prior image if new one fails healthcheck

⸻

6. Acceptance Criteria
	•	.env keys for both environments are fully synced to Vercel
	•	pull-env.sh script fetches and applies changes
	•	Script launches fallback container for downtime prevention
	•	Docker Compose files use .env exclusively
	•	GitHub workflows invoke the sync script during deploy
	•	A fallback container serves users during restarts
	•	Logging, recovery, and versioning are in place
