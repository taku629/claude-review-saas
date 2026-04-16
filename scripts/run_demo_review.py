"""
Demo review script - called by daily-demo.sh
Reviews open PRs in the demo repo and saves reports to local directory.
Usage: python run_demo_review.py --repo owner/repo --output ./demo_reports
"""
import argparse
import os
import sys
from datetime import datetime
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent.parent))

from dotenv import load_dotenv
load_dotenv()

from app.github_client import GitHubClient
from app.reviewer import review_pull_request


def run_demo(repo_name: str, output_dir: str, max_prs: int = 3):
    output_path = Path(output_dir)
    output_path.mkdir(parents=True, exist_ok=True)

    gh = GitHubClient()
    gh_obj = gh.gh.get_repo(repo_name)
    open_prs = list(gh_obj.get_pulls(state="open", sort="updated"))[:max_prs]

    if not open_prs:
        print(f"No open PRs found in {repo_name}")
        return

    for pr in open_prs:
        print(f"Reviewing PR #{pr.number}: {pr.title}")
        try:
            files = gh.get_pr_files(repo_name, pr.number)
            if not files:
                print(f"  → No files, skipping")
                continue

            result = review_pull_request(
                repo=repo_name,
                pr_number=pr.number,
                pr_title=pr.title,
                pr_body=pr.body or "",
                files=files,
            )

            # Save report
            date_str = datetime.utcnow().strftime("%Y-%m-%d")
            filename = output_path / f"{date_str}_PR{pr.number}_review.md"
            filename.write_text(result.markdown_report, encoding="utf-8")
            print(f"  → Score: {result.score}/100, saved to {filename}")

            # Also post comment on the PR
            score_emoji = "🟢" if result.score >= 80 else "🟡" if result.score >= 60 else "🔴"
            comment = (
                f"## 🤖 [Demo] CodeReviewBot\n\n"
                f"{score_emoji} **品質スコア: {result.score}/100**\n\n"
                f"{result.summary}\n\n---\n\n{result.markdown_report}\n\n"
                f"*Demo run: {date_str} | Claude Opus 4.6*"
            )
            url = gh.post_review_comment(repo_name, pr.number, comment)
            print(f"  → Comment posted: {url}")

        except Exception as e:
            print(f"  → Error reviewing PR #{pr.number}: {e}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--repo", required=True, help="owner/repo")
    parser.add_argument("--output", default="./demo_reports", help="Output directory for reports")
    parser.add_argument("--max-prs", type=int, default=3)
    args = parser.parse_args()

    run_demo(args.repo, args.output, args.max_prs)
