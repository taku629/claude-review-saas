#!/usr/bin/env bash
# ローカル起動確認用スモークテスト
# 使い方: bash scripts/smoke_test.sh
set -euo pipefail

BASE_URL="${BASE_URL:-http://localhost:8000}"

echo "=== CodeReviewBot Smoke Test ==="
echo "Target: $BASE_URL"
echo ""

# 1. ヘルスチェック
echo "[1/3] GET /health"
curl -sf "$BASE_URL/health" | python3 -m json.tool
echo ""

# 2. ステータス確認
echo "[2/3] GET /api/status"
curl -sf "$BASE_URL/api/status" | python3 -m json.tool
echo ""

# 3. Swagger UI が存在するか
echo "[3/3] GET /docs"
STATUS=$(curl -s -o /dev/null -w "%{http_code}" "$BASE_URL/docs")
if [ "$STATUS" = "200" ]; then
    echo "✅ /docs OK (Swagger UI available)"
else
    echo "❌ /docs returned HTTP $STATUS"
    exit 1
fi

echo ""
echo "✅ All checks passed! Open $BASE_URL/docs for the full API."
