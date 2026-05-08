import { Octokit } from "@octokit/rest";
import { createAppAuth } from "@octokit/auth-app";

/**
 * Creates an Octokit instance authenticated as a GitHub App installation.
 */
export function createAppOctokit(installationId: number): Octokit {
  const privateKey = (process.env.GITHUB_APP_PRIVATE_KEY ?? "").replace(
    /\\n/g,
    "\n"
  );
  const appId = process.env.GITHUB_APP_ID;

  if (!appId || !privateKey) {
    throw new Error("Missing GITHUB_APP_ID or GITHUB_APP_PRIVATE_KEY");
  }

  return new Octokit({
    authStrategy: createAppAuth,
    auth: {
      appId,
      privateKey,
      installationId,
    },
  });
}

/**
 * Fetches the unified diff for a pull request.
 */
export async function getPullRequestDiff(
  octokit: Octokit,
  owner: string,
  repo: string,
  pullNumber: number
): Promise<string> {
  const response = await octokit.pulls.get({
    owner,
    repo,
    pull_number: pullNumber,
    mediaType: {
      format: "diff",
    },
  });

  // When using the diff media type, the response data is the diff string
  return response.data as unknown as string;
}

/**
 * Posts a review comment on a pull request.
 */
export async function postReviewComment(
  octokit: Octokit,
  owner: string,
  repo: string,
  pullNumber: number,
  body: string
): Promise<void> {
  const appUrl = process.env.NEXTAUTH_URL ?? "https://example.com";
  await octokit.issues.createComment({
    owner,
    repo,
    issue_number: pullNumber,
    body: `## Claude AI Code Review\n\n${body}\n\n---\n*Review powered by [Claude Review SaaS](${appUrl})*`,
  });
}
