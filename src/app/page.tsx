import Link from "next/link";
import { signIn } from "@/lib/auth";

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-neutral-950 text-neutral-100">
      {/* Nav */}
      <nav className="border-b border-neutral-800 px-6 py-4">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <span className="text-xl font-bold text-white">Claude Review</span>
          <form
            action={async () => {
              "use server";
              await signIn("github", { redirectTo: "/dashboard" });
            }}
          >
            <button
              type="submit"
              className="bg-white text-neutral-950 px-4 py-2 rounded-lg text-sm font-medium hover:bg-neutral-200 transition-colors"
            >
              Sign in with GitHub
            </button>
          </form>
        </div>
      </nav>

      {/* Hero */}
      <section className="max-w-6xl mx-auto px-6 py-24 text-center">
        <div className="inline-flex items-center gap-2 bg-neutral-800 border border-neutral-700 rounded-full px-4 py-1.5 text-sm text-neutral-300 mb-8">
          <span className="w-2 h-2 rounded-full bg-green-400 animate-pulse" />
          Powered by Claude claude-opus-4-7
        </div>
        <h1 className="text-5xl md:text-7xl font-bold text-white mb-6 leading-tight">
          AI-Powered Code Reviews<br />
          <span className="text-neutral-400">for every pull request</span>
        </h1>
        <p className="text-xl text-neutral-400 mb-10 max-w-2xl mx-auto">
          Instant, expert-level code reviews on every PR — catch bugs, security issues,
          and code smells before they reach production.
        </p>
        <div className="flex flex-col sm:flex-row gap-4 justify-center">
          <form
            action={async () => {
              "use server";
              await signIn("github", { redirectTo: "/dashboard" });
            }}
          >
            <button
              type="submit"
              className="bg-white text-neutral-950 px-8 py-3 rounded-lg font-semibold text-lg hover:bg-neutral-200 transition-colors w-full sm:w-auto"
            >
              Get Started Free
            </button>
          </form>
          <Link
            href="#pricing"
            className="border border-neutral-700 text-neutral-300 px-8 py-3 rounded-lg font-semibold text-lg hover:border-neutral-500 transition-colors"
          >
            View Pricing
          </Link>
        </div>
        <p className="text-sm text-neutral-500 mt-4">No credit card required · 5 reviews/month free</p>
      </section>

      {/* Features */}
      <section className="max-w-6xl mx-auto px-6 py-20">
        <h2 className="text-3xl font-bold text-center mb-12">
          Everything your team needs
        </h2>
        <div className="grid md:grid-cols-3 gap-8">
          {[
            {
              icon: "⚡",
              title: "Instant Reviews",
              desc: "Get a thorough review seconds after a PR is opened. No waiting for teammates to be available.",
            },
            {
              icon: "🧠",
              title: "Claude AI",
              desc: "Powered by Anthropic's Claude claude-opus-4-7 — the most capable model for nuanced code understanding.",
            },
            {
              icon: "🔗",
              title: "GitHub Native",
              desc: "Reviews appear directly as PR comments. Install the GitHub App and you're done in minutes.",
            },
            {
              icon: "🔴",
              title: "Bug Detection",
              desc: "Catches critical bugs, security vulnerabilities, and logic errors before they reach production.",
            },
            {
              icon: "📊",
              title: "Usage Dashboard",
              desc: "Track all your AI reviews, usage stats, and manage billing from a clean dashboard.",
            },
            {
              icon: "🔒",
              title: "Secure by Design",
              desc: "Webhook signatures verified, diffs never stored beyond the review, GDPR-friendly.",
            },
          ].map((f) => (
            <div key={f.title} className="bg-neutral-900 border border-neutral-800 rounded-xl p-6">
              <div className="text-3xl mb-4">{f.icon}</div>
              <h3 className="text-lg font-semibold mb-2">{f.title}</h3>
              <p className="text-neutral-400 text-sm">{f.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* How it works */}
      <section className="max-w-6xl mx-auto px-6 py-20">
        <h2 className="text-3xl font-bold text-center mb-12">How it works</h2>
        <div className="grid md:grid-cols-4 gap-6">
          {[
            { step: "1", title: "Sign up", desc: "Connect your GitHub account in one click." },
            { step: "2", title: "Install App", desc: "Install the GitHub App on your repos." },
            { step: "3", title: "Open a PR", desc: "Claude reviews the diff automatically." },
            { step: "4", title: "Ship faster", desc: "Act on the review and merge with confidence." },
          ].map((s) => (
            <div key={s.step} className="text-center">
              <div className="w-12 h-12 rounded-full bg-neutral-800 border border-neutral-700 flex items-center justify-center text-xl font-bold mx-auto mb-4">
                {s.step}
              </div>
              <h3 className="font-semibold mb-2">{s.title}</h3>
              <p className="text-neutral-400 text-sm">{s.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Pricing */}
      <section id="pricing" className="max-w-6xl mx-auto px-6 py-20">
        <h2 className="text-3xl font-bold text-center mb-4">Simple pricing</h2>
        <p className="text-neutral-400 text-center mb-12">Start free, upgrade when you need more.</p>
        <div className="grid md:grid-cols-2 gap-8 max-w-3xl mx-auto">
          {/* Free */}
          <div className="bg-neutral-900 border border-neutral-800 rounded-2xl p-8">
            <h3 className="text-xl font-bold mb-2">Free</h3>
            <div className="text-4xl font-bold mb-1">$0</div>
            <p className="text-neutral-400 text-sm mb-8">Forever free</p>
            <ul className="space-y-3 text-sm text-neutral-300 mb-8">
              {["5 AI reviews / month", "All repositories", "GitHub PR comments", "Dashboard access"].map((f) => (
                <li key={f} className="flex items-center gap-2">
                  <span className="text-green-400">✓</span> {f}
                </li>
              ))}
            </ul>
            <form
              action={async () => {
                "use server";
                await signIn("github", { redirectTo: "/dashboard" });
              }}
            >
              <button
                type="submit"
                className="w-full border border-neutral-700 text-neutral-300 py-3 rounded-lg font-medium hover:border-neutral-500 transition-colors"
              >
                Get Started Free
              </button>
            </form>
          </div>

          {/* Pro */}
          <div className="bg-white text-neutral-950 rounded-2xl p-8 relative">
            <div className="absolute -top-3 left-1/2 -translate-x-1/2 bg-neutral-950 text-white text-xs px-3 py-1 rounded-full border border-neutral-700">
              Most Popular
            </div>
            <h3 className="text-xl font-bold mb-2">Pro</h3>
            <div className="text-4xl font-bold mb-1">$19</div>
            <p className="text-neutral-600 text-sm mb-8">per month</p>
            <ul className="space-y-3 text-sm text-neutral-700 mb-8">
              {[
                "Unlimited AI reviews",
                "All repositories",
                "GitHub PR comments",
                "Dashboard access",
                "Priority support",
                "Usage analytics",
              ].map((f) => (
                <li key={f} className="flex items-center gap-2">
                  <span className="text-green-600">✓</span> {f}
                </li>
              ))}
            </ul>
            <form
              action={async () => {
                "use server";
                await signIn("github", { redirectTo: "/dashboard" });
              }}
            >
              <button
                type="submit"
                className="w-full bg-neutral-950 text-white py-3 rounded-lg font-medium hover:bg-neutral-800 transition-colors"
              >
                Start Pro Trial
              </button>
            </form>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-neutral-800 px-6 py-8 text-center text-neutral-500 text-sm">
        <p>© {new Date().getFullYear()} Claude Review. Built with Anthropic Claude AI.</p>
      </footer>
    </div>
  );
}
