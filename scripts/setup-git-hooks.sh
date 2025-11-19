#!/bin/bash

# Setup script to install git hooks for migration management

HOOK_SOURCE="scripts/pre-merge-hook.sh"
HOOK_DEST=".git/hooks/post-merge"

echo "Setting up git hooks..."

# Check if the source hook exists
if [ ! -f "$HOOK_SOURCE" ]; then
  echo "Error: $HOOK_SOURCE not found"
  exit 1
fi

# Configure git to ignore local changes to migration files using skip-worktree
echo "Configuring git to ignore local migration changes..."

if [ -d "supabase/migrations" ]; then
  # Find all migration files and apply skip-worktree
  find supabase/migrations -type f \( -name "*.sql" -o -name "*.json" \) | while read -r file; do
    git update-index --skip-worktree "$file" 2>/dev/null
  done
  echo "Applied skip-worktree to all migration files"
  echo "Local changes to migrations will be ignored by git"
fi

# Make the source hook executable
chmod +x "$HOOK_SOURCE"

# Copy the hook to .git/hooks
cp "$HOOK_SOURCE" "$HOOK_DEST"
chmod +x "$HOOK_DEST"

echo "Installed post-merge hook"

# Set up git alias for safe pulling that overwrites all migration files from remote
git config alias.sync '!f() { git fetch && rm -rf supabase/migrations 2>/dev/null && git pull && git ls-tree -r --name-only origin/$(git rev-parse --abbrev-ref HEAD) supabase/migrations/ | while read file; do mkdir -p "$(dirname "$file")" && git show "origin/$(git rev-parse --abbrev-ref HEAD):$file" > "$file" 2>/dev/null; done && find supabase/migrations -type f \( -name "*.sql" -o -name "*.json" \) 2>/dev/null | while read file; do git update-index --skip-worktree "$file" 2>/dev/null; done; }; f'

echo "Created git sync alias"
echo "Git hooks setup complete. YAY!"
echo ""
echo "Use 'git sync' instead of 'git pull' to automatically clean migrations before pulling"
echo "Migration files are now ignored - CI-generated versions will be used"
