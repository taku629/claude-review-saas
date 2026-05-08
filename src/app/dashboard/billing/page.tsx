import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { redirect } from "next/navigation";
import { PLANS } from "@/lib/stripe";

export const dynamic = "force-dynamic";

export default async function BillingPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/");

  const subscription = await prisma.subscription.findUnique({
    where: { userId: session.user.id },
  });

  const isPro = subscription?.status === "active";

  return (
    <div className="space-y-8 max-w-2xl">
      <div>
        <h1 className="text-2xl font-bold">Billing</h1>
        <p className="text-neutral-400 mt-1">Manage your subscription and billing details.</p>
      </div>

      <div className="bg-neutral-900 border border-neutral-800 rounded-xl p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <p className="font-semibold">{isPro ? PLANS.pro.name : PLANS.free.name} Plan</p>
            <p className="text-sm text-neutral-400 mt-0.5">
              {isPro
                ? `Renews ${subscription?.currentPeriodEnd ? new Date(subscription.currentPeriodEnd).toLocaleDateString() : "—"}`
                : "5 AI reviews per month"}
            </p>
          </div>
          <span
            className={`text-xs px-3 py-1 rounded-full font-medium border ${
              isPro
                ? "bg-amber-400/10 text-amber-400 border-amber-400/20"
                : "bg-neutral-800 text-neutral-400 border-neutral-700"
            }`}
          >
            {isPro ? "PRO" : "FREE"}
          </span>
        </div>

        {isPro ? (
          <form action="/api/stripe/portal" method="POST">
            <button
              type="submit"
              className="w-full border border-neutral-700 text-neutral-300 py-2.5 rounded-lg text-sm font-medium hover:border-neutral-500 transition-colors"
            >
              Manage Subscription
            </button>
          </form>
        ) : (
          <form action="/api/stripe/checkout" method="POST">
            <button
              type="submit"
              className="w-full bg-white text-neutral-950 py-2.5 rounded-lg text-sm font-semibold hover:bg-neutral-200 transition-colors"
            >
              Upgrade to Pro — $19/month
            </button>
          </form>
        )}
      </div>

      <div className="bg-neutral-900 border border-neutral-800 rounded-xl p-6">
        <h2 className="font-semibold mb-4">Plan Comparison</h2>
        <table className="w-full text-sm">
          <thead>
            <tr className="text-neutral-400 text-left">
              <th className="pb-3 font-medium">Feature</th>
              <th className="pb-3 font-medium">Free</th>
              <th className="pb-3 font-medium">Pro</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-800">
            {[
              ["Reviews / month", "5", "Unlimited"],
              ["All repositories", "✓", "✓"],
              ["GitHub PR comments", "✓", "✓"],
              ["Dashboard access", "✓", "✓"],
              ["Priority support", "—", "✓"],
              ["Usage analytics", "—", "✓"],
            ].map(([feature, free, pro]) => (
              <tr key={feature}>
                <td className="py-3 text-neutral-300">{feature}</td>
                <td className="py-3 text-neutral-400">{free}</td>
                <td className="py-3 text-white font-medium">{pro}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
