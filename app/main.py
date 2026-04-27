"""
CodeReviewBot - FastAPI main application
AI-powered code review SaaS using Claude Opus 4.6
"""
import os
import hmac
import hashlib
import json
from datetime import datetime
from fastapi import FastAPI, Request, HTTPException, Header, BackgroundTasks
from fastapi.responses import JSONResponse, FileResponse
from fastapi.staticfiles import StaticFiles
from dotenv import load_dotenv

from app.models import ReviewRequest, WebhookPayload
from app.reviewer import review_pull_request
from app.github_client import GitHubClient, verify_github_signature
from app.billing import BillingManager

load_dotenv()

app = FastAPI(
    title="CodeReviewBot",
    description="AI自動コードレビューSaaS - Claude Opus 4.6 powered",
    version="1.0.0",
)

billing = BillingManager()

# Serve landing page
_static_dir = os.path.join(os.path.dirname(__file__), "static")
if os.path.isdir(_static_dir):
    app.mount("/static", StaticFiles(directory=_static_dir), name="static")

@app.get("/")
def index():
    return FileResponse(os.path.join(_static_dir, "index.html"))


# ── Health & Status ────────────────────────────────────────────────────────────

@app.get("/health")
def health():
    return {"status": "ok", "timestamp": datetime.utcnow().isoformat()}


@app.get("/api/status")
def status():
    return {
        "service": "CodeReviewBot",
        "version": "1.0.0",
        "model": "claude-opus-4-6",
        "free_trials": int(os.environ.get("MAX_FREE_TRIALS", 3)),
        "monthly_price_jpy": 2980,
    }


# ── GitHub Webhook ─────────────────────────────────────────────────────────────

@app.post("/webhook/github")
async def github_webhook(
    request: Request,
    background_tasks: BackgroundTasks,
    x_hub_signature_256: str = Header(None),
    x_github_event: str = Header(None),
):
    """Receive GitHub PR webhook → trigger background review."""
    body = await request.body()

    # Verify webhook signature
    webhook_secret = os.environ.get("GITHUB_WEBHOOK_SECRET", "")
    if webhook_secret and not verify_github_signature(body, x_hub_signature_256 or "", webhook_secret):
        raise HTTPException(status_code=401, detail="Invalid webhook signature")

    # Only process PR events
    if x_github_event != "pull_request":
        return {"status": "ignored", "event": x_github_event}

    payload = json.loads(body)
    action = payload.get("action", "")

    # Only review on PR open or re-open
    if action not in ("opened", "reopened", "synchronize"):
        return {"status": "ignored", "action": action}

    pr = payload["pull_request"]
    repo = payload["repository"]
    sender = payload["sender"]

    user_id = sender["login"]
    repo_full_name = repo["full_name"]
    pr_number = pr["number"]

    # Check billing
    allowed, reason = billing.can_use_service(user_id)
    if not allowed:
        gh = GitHubClient()
        app_url = os.environ.get("APP_URL", "http://localhost:8000").rstrip("/")
        gh.post_review_comment(
            repo_full_name,
            pr_number,
            "## CodeReviewBot\n\n無料トライアル（3回）を使い切りました。\n"
            f"継続利用は月額2,980円のプランをご契約ください。\n\n"
            f"👉 {app_url}/subscribe",
        )
        return {"status": "trial_exhausted", "user": user_id}

    # Run review in background (webhook must return quickly)
    background_tasks.add_task(
        _run_review_and_comment,
        repo_full_name=repo_full_name,
        pr_number=pr_number,
        pr_title=pr["title"],
        pr_body=pr.get("body") or "",
        base_branch=pr["base"]["ref"],
        user_id=user_id,
    )

    # Count trial usage
    if "trial" in reason:
        billing.consume_trial(user_id)

    return {"status": "queued", "pr": pr_number, "user": user_id}


async def _run_review_and_comment(
    repo_full_name: str,
    pr_number: int,
    pr_title: str,
    pr_body: str,
    base_branch: str,
    user_id: str,
):
    """Background task: review PR and post comment."""
    try:
        gh = GitHubClient()
        files = gh.get_pr_files(repo_full_name, pr_number)

        if not files:
            gh.post_review_comment(repo_full_name, pr_number, "変更ファイルが見つかりませんでした。")
            return

        result = review_pull_request(
            repo=repo_full_name,
            pr_number=pr_number,
            pr_title=pr_title,
            pr_body=pr_body,
            files=files,
        )

        # Build comment body
        score_emoji = "🟢" if result.score >= 80 else "🟡" if result.score >= 60 else "🔴"
        comment = f"""## 🤖 CodeReviewBot - 自動コードレビュー

{score_emoji} **品質スコア: {result.score}/100**

### 概要
{result.summary}

---

{result.markdown_report}

---
*このレビューは [CodeReviewBot]({os.environ.get("APP_URL", "https://your-app.onrender.com")}) (Claude Opus 4.6) により自動生成されました。*
"""
        gh.post_review_comment(repo_full_name, pr_number, comment)

    except Exception as e:
        # Best-effort error notification
        try:
            gh = GitHubClient()
            gh.post_review_comment(
                repo_full_name, pr_number,
                f"## CodeReviewBot\n\nレビュー中にエラーが発生しました: `{str(e)[:200]}`"
            )
        except Exception:
            pass


# ── Manual Review API ──────────────────────────────────────────────────────────

@app.post("/api/review")
async def manual_review(
    req: ReviewRequest,
    x_user_id: str = Header(...),
    x_user_email: str = Header(None),
):
    """Manual review endpoint for API users."""
    allowed, reason = billing.can_use_service(x_user_id)
    if not allowed:
        raise HTTPException(
            status_code=402,
            detail={
                "error": "trial_exhausted",
                "message": "無料トライアルを使い切りました。月額2,980円のプランに加入してください。",
                "subscribe_url": "https://your-domain.com/subscribe",
            },
        )

    gh = GitHubClient(token=req.github_token)
    files = gh.get_pr_files(req.repo_full_name, req.pr_number)

    if not files:
        raise HTTPException(status_code=404, detail="変更ファイルが見つかりません。")

    result = review_pull_request(
        repo=req.repo_full_name,
        pr_number=req.pr_number,
        pr_title=req.pr_title,
        pr_body=req.pr_body or "",
        files=files,
    )

    if "trial" in reason:
        billing.consume_trial(x_user_id, x_user_email)

    return {
        "score": result.score,
        "summary": result.summary,
        "issues": result.issues,
        "suggestions": result.suggestions,
        "security_flags": result.security_flags,
        "markdown_report": result.markdown_report,
        "usage": {"trials_remaining": max(0, int(os.environ.get("MAX_FREE_TRIALS", 3)) - billing.get_or_create_user(x_user_id).trials_used)},
    }


# ── Stripe Webhook ─────────────────────────────────────────────────────────────

@app.post("/webhook/stripe")
async def stripe_webhook(
    request: Request,
    stripe_signature: str = Header(None),
):
    """Handle Stripe subscription events."""
    body = await request.body()
    result = billing.handle_stripe_webhook(body, stripe_signature or "")
    if "error" in result:
        raise HTTPException(status_code=400, detail=result["error"])
    return result


# ── Subscription flow ──────────────────────────────────────────────────────────

@app.post("/api/subscribe")
async def create_checkout(
    x_user_id: str = Header(...),
    x_user_email: str = Header(...),
):
    """Create Stripe Checkout session. Returns redirect URL."""
    url = billing.create_checkout_session(x_user_id, x_user_email)
    return {"checkout_url": url}


@app.get("/api/billing/status")
async def billing_status(x_user_id: str = Header(...)):
    """Check user's subscription and trial status."""
    allowed, reason = billing.can_use_service(x_user_id)
    user = billing.get_or_create_user(x_user_id)
    return {
        "user_id": x_user_id,
        "is_subscribed": user.is_subscribed,
        "trials_used": user.trials_used,
        "trials_remaining": max(0, int(os.environ.get("MAX_FREE_TRIALS", 3)) - user.trials_used),
        "can_use": allowed,
    }


# ── Checkout result pages ───────────────────────────────────────────────────────

@app.get("/success")
def checkout_success():
    return FileResponse(os.path.join(_static_dir, "success.html"))


@app.get("/cancel")
def checkout_cancel():
    return FileResponse(os.path.join(_static_dir, "cancel.html"))
