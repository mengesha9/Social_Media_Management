#!/bin/bash

# pull-env.sh: Pulls env vars from Vercel and writes to .env

VERCEL_API_KEY="${VERCEL_API_KEY:-your-vercel-api-key}"
PROJECT_ID="${PROJECT_ID:-your-vercel-project-id}"
ENV_FILE=".env"

echo "[+] Fetching env vars from Vercel..."

RESPONSE=$(curl -s -X GET "https://api.vercel.com/v10/projects/${PROJECT_ID}/env" \
  -H "Authorization: Bearer ${VERCEL_API_KEY}")

if [[ -z "$RESPONSE" || "$RESPONSE" == *"error"* ]]; then
  echo "[!] Failed to fetch env vars from Vercel."
  exit 1
fi

echo "[+] Writing .env file..."
echo "# Auto-generated from Vercel" > $ENV_FILE

echo "$RESPONSE" | jq -r '.envs[] | "\(.key)=\(.value)"' >> $ENV_FILE

echo "[✓] Done. .env file written with $(wc -l < $ENV_FILE) entries."
# test trigger after env script change
