#!/usr/bin/env bash
# Game-Lab-6 Multi-Agent Git Worktree Manager
# Usage:
#   bash tools/worktree_setup.sh create v54 compact   # Creates 2 isolated worktrees: core, combat
#   bash tools/worktree_setup.sh create v54 full      # Creates 5 isolated worktrees: data, board, battle, ui, qa
#   bash tools/worktree_setup.sh list                 # Lists active worktrees
#   bash tools/worktree_setup.sh clean                # Removes all sibling Game-Lab-6-* worktrees

set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
PARENT_DIR="$(dirname "$ROOT_DIR")"
REPO_NAME="$(basename "$ROOT_DIR")"
cd "$ROOT_DIR"

CMD="${1:-list}"

case "$CMD" in
  create)
    MILESTONE="${2:-sprint}"
    PRESET="${3:-compact}"
    if [[ "$PRESET" == "full" ]]; then
      ROLES=(data board battle ui qa)
    else
      ROLES=(core combat)
    fi
    for role in "${ROLES[@]}"; do
      WT_PATH="$PARENT_DIR/${REPO_NAME}-${role}"
      BRANCH="feat/${MILESTONE}-${role}"
      if [[ -d "$WT_PATH" ]]; then
        echo "⚠️  Worktree already exists: $WT_PATH"
      else
        if git show-ref --verify --quiet "refs/heads/$BRANCH"; then
          git worktree add "$WT_PATH" "$BRANCH"
        else
          git worktree add "$WT_PATH" -b "$BRANCH"
        fi
        echo "✅ Created worktree: $WT_PATH (branch: $BRANCH)"
      fi
    done
    ;;
  list)
    git worktree list
    ;;
  clean)
    for role in data board battle ui qa core combat; do
      WT_PATH="$PARENT_DIR/${REPO_NAME}-${role}"
      if [[ -d "$WT_PATH" ]]; then
        git worktree remove "$WT_PATH" --force
        echo "🧹 Removed worktree: $WT_PATH"
      fi
    done
    git worktree prune
    git worktree list
    ;;
  *)
    echo "Usage: bash tools/worktree_setup.sh {create <milestone> [compact|full] | list | clean}"
    exit 1
    ;;
esac
