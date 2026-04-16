from pydantic import BaseModel
from typing import Optional
from datetime import datetime


class PRFile(BaseModel):
    filename: str
    status: str  # added, modified, removed
    patch: Optional[str] = None
    additions: int = 0
    deletions: int = 0


class ReviewRequest(BaseModel):
    repo_full_name: str   # "owner/repo"
    pr_number: int
    pr_title: str
    pr_body: Optional[str] = ""
    base_branch: str = "main"
    head_branch: str
    github_token: Optional[str] = None  # per-user token (optional override)


class ReviewResult(BaseModel):
    summary: str
    issues: list[str]
    suggestions: list[str]
    security_flags: list[str]
    score: int  # 0-100
    markdown_report: str


class UserRecord(BaseModel):
    user_id: str  # GitHub username or email
    email: Optional[str] = None
    trials_used: int = 0
    is_subscribed: bool = False
    stripe_customer_id: Optional[str] = None
    stripe_subscription_id: Optional[str] = None
    created_at: datetime = datetime.utcnow()


class WebhookPayload(BaseModel):
    """GitHub PR webhook payload (simplified)"""
    action: str
    number: int
    pull_request: dict
    repository: dict
    sender: dict
