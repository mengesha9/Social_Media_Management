#!/bin/bash

# Clean frontend
rimraf ./frontend/node_modules ./frontend/.next ./frontend/dist || true

# Clean express-api
rimraf ./express-api/node_modules ./express-api/dist || true

# Clean packages
rimraf ./packages/db/node_modules ./packages/db/dist || true
rimraf ./packages/logger/node_modules ./packages/logger/dist || true
rimraf ./packages/llm/node_modules ./packages/llm/dist || true
rimraf ./packages/encryption/node_modules ./packages/encryption/dist || true

# Clean sigma-engine
rimraf ./sigma-engine/node_modules ./sigma-engine/dist || true

# Clean root node_modules
rimraf ./node_modules || true

# Stop Supabase
supabase stop --all --no-backup || true