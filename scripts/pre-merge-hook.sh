#!/bin/bash

# Post-merge hook to restore migration files from remote after pulling
# This ensures CI-generated migrations are always used

echo "📥 Restoring migration files from remote..."

# Get the remote tracking branch
REMOTE_BRANCH=$(git rev-parse --abbrev-ref --symbolic-full-name @{u} 2>/dev/null)

if [ -z "$REMOTE_BRANCH" ]; then
  echo "No remote tracking branch found, skipping migration restore"
  exit 0
fi

# Delete ALL local migration files and folders
if [ -d "supabase/migrations" ]; then
  echo "Deleting all local migration files..."
  rm -rf supabase/migrations
  echo "Deleted local migrations"
fi

# Extract the ENTIRE migrations directory from the remote branch using git archive
echo "Extracting complete migration files from $REMOTE_BRANCH..."
if git archive --remote=origin "$(git rev-parse --abbrev-ref HEAD)" supabase/migrations/ 2>/dev/null | tar -x 2>/dev/null; then
  echo "Extracted migrations from remote"
else
  # Fallback: use git show to extract the directory tree
  echo "Using fallback method..."
  git show "$REMOTE_BRANCH:supabase/migrations/" &>/dev/null || { echo "No migrations found on remote"; exit 0; }

  # Get list of all files in the migrations directory from remote
  git ls-tree -r --name-only "$REMOTE_BRANCH" supabase/migrations/ | while read -r file; do
    mkdir -p "$(dirname "$file")"
    git show "$REMOTE_BRANCH:$file" > "$file" 2>/dev/null
  done
  echo "Restored complete migrations from $REMOTE_BRANCH"
fi

# Reapply skip-worktree to all migration files
if [ -d "supabase/migrations" ]; then
  find supabase/migrations -type f \( -name "*.sql" -o -name "*.json" \) | while read -r file; do
    git update-index --skip-worktree "$file" 2>/dev/null
  done
  echo "Reapplied skip-worktree to migration files"
fi

echo "Migration restore complete. YAY!"

exit 0
