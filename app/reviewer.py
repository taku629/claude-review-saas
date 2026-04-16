"""
Claude API integration for code review.
Uses claude-opus-4-6 with adaptive thinking + prompt caching on the system prompt.
"""
import anthropic
from app.models import ReviewResult, PRFile

client = anthropic.Anthropic()

# System prompt is stable across all reviews — cache it for ~90% cost reduction
SYSTEM_PROMPT = """You are an expert code reviewer specializing in security, performance, and maintainability.

Your task is to review GitHub Pull Request diffs and produce a structured Markdown report.

## Review criteria

### 1. Code Quality (コード品質)
- Readability and naming conventions
- DRY principle violations
- Unnecessary complexity or dead code
- Missing error handling

### 2. Security (セキュリティ)
- SQL injection / XSS / CSRF / SSRF risks
- Hardcoded secrets or credentials
- Insecure dependencies or API usage
- Input validation gaps
- OWASP Top 10 issues

### 3. Performance (パフォーマンス)
- N+1 queries or unnecessary DB calls
- Missing indices or caching opportunities
- Memory leaks or resource misuse
- Inefficient algorithms (O complexity)

### 4. Maintainability (保守性)
- Missing tests for changed logic
- Overly complex functions (>20 lines)
- Lack of documentation for public APIs
- Breaking changes without migration path

## Output format

Always respond in the following exact JSON structure (no markdown code fences, raw JSON only):
{
  "summary": "2-3 sentence overview of the PR",
  "score": <integer 0-100>,
  "issues": ["issue1", "issue2"],
  "suggestions": ["suggestion1", "suggestion2"],
  "security_flags": ["flag1"],
  "markdown_report": "<full Markdown report in Japanese>"
}

The markdown_report field must be a complete, well-formatted Markdown document in Japanese that covers all four review criteria above."""


def _build_review_prompt(
    repo: str,
    pr_number: int,
    pr_title: str,
    pr_body: str,
    files: list[PRFile],
) -> str:
    lines = [
        f"# PR Review Request",
        f"**Repository:** {repo}",
        f"**PR #{pr_number}:** {pr_title}",
    ]
    if pr_body:
        lines.append(f"**Description:** {pr_body[:500]}")
    lines.append("")
    lines.append("## Changed Files")

    for f in files:
        lines.append(f"\n### `{f.filename}` ({f.status}, +{f.additions}/-{f.deletions})")
        if f.patch:
            # Truncate large diffs to stay within token budget
            patch = f.patch[:3000] if len(f.patch) > 3000 else f.patch
            lines.append(f"```diff\n{patch}\n```")

    lines.append("\nPlease review the above changes and respond with the JSON structure specified in your instructions.")
    return "\n".join(lines)


def review_pull_request(
    repo: str,
    pr_number: int,
    pr_title: str,
    pr_body: str,
    files: list[PRFile],
) -> ReviewResult:
    """
    Send a PR diff to Claude for review.
    Uses prompt caching on system prompt + adaptive thinking.
    """
    prompt = _build_review_prompt(repo, pr_number, pr_title, pr_body, files)

    # Stream the response (PR diffs can produce long outputs)
    with client.messages.stream(
        model="claude-opus-4-6",
        max_tokens=8192,
        thinking={"type": "adaptive"},
        system=[
            {
                "type": "text",
                "text": SYSTEM_PROMPT,
                "cache_control": {"type": "ephemeral"},  # Cache system prompt (~90% cheaper on repeat calls)
            }
        ],
        messages=[{"role": "user", "content": prompt}],
    ) as stream:
        final = stream.get_final_message()

    # Extract text from response
    raw = ""
    for block in final.content:
        if block.type == "text":
            raw = block.text
            break

    # Parse JSON response from Claude
    import json, re

    # Strip markdown code fences if Claude wrapped it anyway
    raw = re.sub(r"^```json\s*", "", raw.strip())
    raw = re.sub(r"\s*```$", "", raw)

    try:
        data = json.loads(raw)
    except json.JSONDecodeError:
        # Fallback: extract what we can
        data = {
            "summary": "レビューの解析中にエラーが発生しました。",
            "score": 50,
            "issues": [],
            "suggestions": [],
            "security_flags": [],
            "markdown_report": f"# コードレビュー結果\n\n{raw}",
        }

    return ReviewResult(
        summary=data.get("summary", ""),
        score=data.get("score", 50),
        issues=data.get("issues", []),
        suggestions=data.get("suggestions", []),
        security_flags=data.get("security_flags", []),
        markdown_report=data.get("markdown_report", ""),
    )
