#!/usr/bin/env bash
# daily-demo.sh
# 毎夜2時にデモPRをレビューしてGitHubに結果をコミット → ポートフォリオに蓄積
# crontab: 0 2 * * * ~/claude-review-saas/scripts/daily-demo.sh >> /var/log/review-bot.log 2>&1

set -euo pipefail

PROJECT_DIR="$HOME/claude-review-saas"
DEMO_REPO="${DEMO_GITHUB_REPO:-your-username/demo-repo}"  # Set in environment
LOG_PREFIX="[$(date '+%Y-%m-%d %H:%M:%S')] [daily-demo]"

echo "$LOG_PREFIX Starting demo review..."

# Load env
if [ -f "$PROJECT_DIR/.env" ]; then
    set -a && source "$PROJECT_DIR/.env" && set +a
fi

# Activate venv if it exists
if [ -f "$PROJECT_DIR/venv/bin/activate" ]; then
    source "$PROJECT_DIR/venv/bin/activate"
fi

# Run the demo review script
python3 "$PROJECT_DIR/scripts/run_demo_review.py" \
    --repo "$DEMO_REPO" \
    --output "$PROJECT_DIR/demo_reports"

echo "$LOG_PREFIX Demo review complete."

# Commit reports to the demo repo (for portfolio visibility)
REPORTS_DIR="$PROJECT_DIR/demo_reports"
if [ -d "$REPORTS_DIR/.git" ]; then
    cd "$REPORTS_DIR"
    git add -A
    git diff --cached --quiet || \
        git commit -m "demo: add review report $(date '+%Y-%m-%d')" && \
        git push origin main
    echo "$LOG_PREFIX Reports pushed to GitHub."
fi
