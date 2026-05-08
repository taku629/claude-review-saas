import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { redirect } from "next/navigation";
import Link from "next/link";
import { PLANS } from "@/lib/stripe";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/");

  const userId = session.user.id;

  const [subscription, reviews, reviewsThisMonth] = await Promise.all([
    prisma.subscription.findUnique({ where: { userId } }),
    prisma.review.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take: 10,
    }),
    prisma.review.count({
      where: {
        userId,
        createdAt: { gte: new Date(new Date().getFullYear(), new Date().getMonth(), 1) },
      },
    }),
  ]);

  const isPro = subscription?.status === "active";
  const plan = isPro ? PLANS.pro : PLANS.free;
  const limit = isPro ? "Unlimited" : PLANS.free.reviewsPerMonth;
  const usage = `${reviewsThisMonth}${typeof limit === "number" ? ` / ${limit}` : ""}`;

  return (
    <div className="space-y-8">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold">Dashboard</h1>
        <p className="text-neutral-400 mt-1">Welcome back, {session.user.name}</p>
      </div>

      {/* Stats */}
      <div className="grid md:grid-cols-3 gap-6">
        <div className="bg-neutral-900 border border-neutral-800 rounded-xl p-6">
          <p className="text-sm text-neutral-400 mb-1">Current Plan</p>
          <div className="flex items-center gap-2">
            <span className="text-2xl font-bold">{plan.name}</span>
            <span
              className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                isPro
                  ? "bg-amber-400/10 text-amber-400 border border-amber-400/20"
                  : "bg-neutral-800 text-neutral-400 border border-neutral-700"
              }`}
            >
              {isPro ? "PRO" : "FREE"}
            </span>
          </div>
        </div>
        <div className="bg-neutral-900 border border-neutral-800 rounded-xl p-6">
          <p className="text-sm text-neutral-400 mb-1">Reviews This Month</p>
          <p className="text-2xl font-bold">{usage}</p>
        </div>
        <div className="bg-neutral-900 border border-neutral-800 rounded-xl p-6">
          <p className="text-sm text-neutral-400 mb-1">Total Reviews</p>
          <p className="text-2xl font-bold">{await prisma.review.count({ where: { userId } })}</p>
        </div>
      </div>

      {/* Upgrade banner */}
      {!isPro && reviewsThisMonth >= PLANS.free.reviewsPerMonth - 1 && (
        <div className="bg-amber-400/10 border border-amber-400/20 rounded-xl p-6 flex items-center justify-between">
          <div>
            <p className="font-semibold text-amber-400">Running low on reviews</p>
            <p className="text-sm text-neutral-400 mt-1">
              You have used {reviewsThisMonth} of {PLANS.free.reviewsPerMonth} free reviews this month.
            </p>
          </div>
          <form action="/api/stripe/checkout" method="POST">
            <button
              type="submit"
              className="bg-white text-neutral-950 px-5 py-2 rounded-lg text-sm font-semibold hover:bg-neutral-200 transition-colors"
            >
              Upgrade to Pro
            </button>
          </form>
        </div>
      )}

      {/* GitHub App instructions */}
      <div className="bg-neutral-900 border border-neutral-800 rounded-xl p-6">
        <h2 className="font-semibold mb-3">Install the GitHub App</h2>
        <p className="text-sm text-neutral-400 mb-4">
          To start receiving AI code reviews, install the GitHub App on your repositories.
        </p>
        <a
          href={`https://github.com/apps/${process.env.GITHUB_APP_SLUG ?? "claude-review"}/installations/new`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 bg-neutral-800 border border-neutral-700 text-sm px-4 py-2 rounded-lg hover:border-neutral-500 transition-colors"
        >
          <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
            <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0 0 24 12c0-6.63-5.37-12-12-12z" />
          </svg>
          Install GitHub App
        </a>
      </div>

      {/* Recent Reviews */}
      <div>
        <h2 className="font-semibold mb-4">Recent Reviews</h2>
        {reviews.length === 0 ? (
          <div className="bg-neutral-900 border border-neutral-800 rounded-xl p-12 text-center">
            <p className="text-neutral-500 text-sm">No reviews yet.</p>
            <p className="text-neutral-600 text-xs mt-1">
              Install the GitHub App and open a pull request to get started.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {reviews.map((review) => (
              <div
                key={review.id}
                className="bg-neutral-900 border border-neutral-800 rounded-xl p-5 flex items-center justify-between"
              >
                <div>
                  <p className="font-medium text-sm">{review.prTitle}</p>
                  <p className="text-xs text-neutral-500 mt-0.5">
                    {review.repoFullName} · PR #{review.prNumber} ·{" "}
                    {new Date(review.createdAt).toLocaleDateString()}
                  </p>
                </div>
                <a
                  href={review.prUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs text-neutral-400 hover:text-white transition-colors"
                >
                  View PR →
                </a>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
