import { NextRequest, NextResponse } from "next/server";
import { createHmac, timingSafeEqual } from "crypto";
import { prisma } from "@/lib/db";
import { createAppOctokit, getPullRequestDiff, postReviewComment } from "@/lib/github";
import { reviewPullRequest } from "@/lib/claude";
import { PLANS } from "@/lib/stripe";

function verifySignature(payload: string, signature: string, secret: string): boolean {
  const expected = `sha256=${createHmac("sha256", secret).update(payload).digest("hex")}`;
  try {
    return timingSafeEqual(Buffer.from(signature), Buffer.from(expected));
  } catch {
    return false;
  }
}

export async function POST(req: NextRequest) {
  const rawBody = await req.text();
  const signature = req.headers.get("x-hub-signature-256") ?? "";
  const event = req.headers.get("x-github-event") ?? "";
  const webhookSecret = process.env.GITHUB_WEBHOOK_SECRET;

  if (!webhookSecret) {
    return NextResponse.json({ error: "Missing GITHUB_WEBHOOK_SECRET" }, { status: 500 });
  }

  if (!verifySignature(rawBody, signature, webhookSecret)) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  const payload = JSON.parse(rawBody);

  // Handle installation lifecycle
  if (event === "installation") {
    const { action, installation } = payload;
    if (action === "created") {
      await prisma.installation.upsert({
        where: { installationId: installation.id },
        create: {
          installationId: installation.id,
          accountLogin: installation.account.login,
          accountType: installation.account.type,
        },
        update: { suspended: false },
      });
    } else if (action === "deleted") {
      await prisma.installation.updateMany({
        where: { installationId: installation.id },
        data: { suspended: true },
      });
    }
    return NextResponse.json({ ok: true });
  }

  // Handle PR events
  if (event === "pull_request") {
    const { action, pull_request: pr, repository, installation } = payload;

    if (!installation?.id) {
      return NextResponse.json({ error: "Missing installation ID" }, { status: 400 });
    }

    if (!["opened", "synchronize", "reopened"].includes(action)) {
      return NextResponse.json({ ok: true, skipped: true });
    }

    const repoFullName: string = repository.full_name;
    const [owner, repo] = repoFullName.split("/");
    const installationId: number = installation.id;

    // Find the user who owns this repo or installation
    const installationRecord = await prisma.installation.findUnique({
      where: { installationId },
    });
    if (!installationRecord) {
      return NextResponse.json({ error: "Installation not found" }, { status: 404 });
    }

    const user = await prisma.user.findFirst({
      where: { githubLogin: installationRecord.accountLogin },
      include: { subscription: true },
    });

    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    // Check usage limits
    const isPro = user.subscription?.status === "active";
    if (!isPro) {
      const startOfMonth = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
      const usedThisMonth = await prisma.review.count({
        where: { userId: user.id, createdAt: { gte: startOfMonth } },
      });
      if (usedThisMonth >= PLANS.free.reviewsPerMonth) {
        const octokit = createAppOctokit(installationId);
        await postReviewComment(
          octokit,
          owner,
          repo,
          pr.number,
          `⚠️ **Review limit reached** — You've used all ${PLANS.free.reviewsPerMonth} free reviews this month.\n\nUpgrade to Pro for unlimited reviews: [Claude Review](${process.env.NEXTAUTH_URL}/dashboard/billing)`
        );
        return NextResponse.json({ ok: true, limited: true });
      }
    }

    // Perform the review asynchronously (don't block the webhook response)
    void (async () => {
      try {
        const octokit = createAppOctokit(installationId);
        const diff = await getPullRequestDiff(octokit, owner, repo, pr.number);
        const result = await reviewPullRequest({
          diff,
          prTitle: pr.title,
          prBody: pr.body ?? "",
          repoName: repoFullName,
        });
        await postReviewComment(octokit, owner, repo, pr.number, result.review);
        await prisma.review.create({
          data: {
            userId: user.id,
            repoFullName,
            prNumber: pr.number,
            prTitle: pr.title,
            prUrl: pr.html_url,
            reviewBody: result.review,
            inputTokens: result.inputTokens,
            outputTokens: result.outputTokens,
          },
        });
      } catch (err) {
        console.error("[webhook] review failed:", err);
        try {
          const octokit = createAppOctokit(installationId);
          await postReviewComment(
            octokit,
            owner,
            repo,
            pr.number,
            "⚠️ Claude Review failed to process this pull request. Please retry by pushing a new commit or reopening the PR."
          );
        } catch (commentErr) {
          console.error("[webhook] failed to post fallback comment:", commentErr);
        }
      }
    })();

    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ ok: true, ignored: true });
}
