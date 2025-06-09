#!/bin/bash

# Database Migration Script
# Standardized workflow for database migrations across the project

set -e

echo "🚀 Starting database migration process..."

# Step 1: Reset Supabase database
echo "📦 Resetting Supabase database..."
cd Frontend
supabase db reset

# Step 2: Apply current migrations
echo "⬆️ Applying current migrations..."
supabase migration up

# Step 3: Generate new migrations from schema changes
echo "🔄 Generating new migrations from schema changes..."
cd ../packages/db
npx drizzle-kit generate

# Step 4: Apply new migrations
echo "⬆️ Applying new migrations..."
cd ../../Frontend
supabase migration up

echo "✅ Database migration completed successfully!"
echo ""
echo "Next steps:"
echo "- Review the generated migration files"
echo "- Test your application"
echo "- Commit changes if everything works correctly" 