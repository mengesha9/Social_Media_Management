#!/bin/bash
set -e

COMPOSE_FILE="agent-api/compose.dev.yaml"
BACKUP_FILE="${COMPOSE_FILE}.bak"

echo "Sanitizing sensitive information in $COMPOSE_FILE"

# Create a backup
cp $COMPOSE_FILE $BACKUP_FILE

# Replace sensitive API keys and tokens with placeholders
sed -i.tmp "s|OPENAI_API_KEY: \"sk-proj-.*\"|OPENAI_API_KEY: \"<OPENAI_API_KEY>\"|g" $COMPOSE_FILE
sed -i.tmp "s|TOGETHER_API_KEY: \"[0-9a-f]*\"|TOGETHER_API_KEY: \"<TOGETHER_API_KEY>\"|g" $COMPOSE_FILE
sed -i.tmp "s|REDPILL_API_KEY: \".*\"|REDPILL_API_KEY: \"<REDPILL_API_KEY>\"|g" $COMPOSE_FILE
sed -i.tmp "s|BIRDPEYE_API_KEY: \".*\"|BIRDPEYE_API_KEY: \"<BIRDPEYE_API_KEY>\"|g" $COMPOSE_FILE
sed -i.tmp "s|HELIUS_API_KEY: \".*\"|HELIUS_API_KEY: \"<HELIUS_API_KEY>\"|g" $COMPOSE_FILE
sed -i.tmp "s|DATABASE_URL=postgres://.*|DATABASE_URL=<DATABASE_URL>|g" $COMPOSE_FILE

# Remove temporary files
rm "${COMPOSE_FILE}.tmp"

echo "Sensitive information sanitized in $COMPOSE_FILE"
echo "Original file backed up as $BACKUP_FILE"
echo ""
echo "To restore the original file with sensitive information, run:"
echo "mv $BACKUP_FILE $COMPOSE_FILE" 