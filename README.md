# Claude Review SaaS

AI-powered code reviews for every GitHub pull request, powered by [Anthropic Claude](https://anthropic.com).

## Overview

Claude Review automatically reviews pull requests when they are opened or updated. It posts a structured review comment directly on the PR with:

- Bug detection and security issues
- Code quality feedback
- Best-practice suggestions
- An overall verdict (Approve / Approve with suggestions / Request changes)

Monetized via Stripe subscriptions: **Free** (5 reviews/month) and **Pro** (unlimited, $19/month).

```
┌─────────────────────────────────────────────────────┐
│                   Architecture                       │
│                                                      │
│  GitHub PR  ──webhook──▶  /api/webhook/github        │
│                               │                      │
│                          verify sig                  │
│                               │                      │
│                         check limits ◀── Postgres    │
│                               │                      │
│                         fetch diff                   │
│                               │                      │
│                         Claude API                   │
│                               │                      │
│                         post comment                 │
│                               │                      │
│                         save Review ──▶ Postgres     │
│                                                      │
│  Browser ──▶ Next.js dashboard (NextAuth + Stripe)   │
└─────────────────────────────────────────────────────┘
```

## Tech Stack

| Layer | Technology |
|---|---|
| Framework | Next.js 15 (App Router) |
| Language | TypeScript |
| Styling | Tailwind CSS |
| Auth | NextAuth.js v5 (GitHub OAuth) |
| Database | PostgreSQL via Prisma |
| AI | Anthropic Claude claude-opus-4-7 |
| Billing | Stripe Subscriptions |
| GitHub integration | GitHub App + `@octokit/rest` |

## Prerequisites

- Node.js 20+
- PostgreSQL database (local or hosted)
- [GitHub OAuth App](https://docs.github.com/en/apps/oauth-apps/building-oauth-apps/creating-an-oauth-app)
- [GitHub App](https://docs.github.com/en/apps/creating-github-apps/about-creating-github-apps/about-creating-github-apps)
- [Anthropic API key](https://console.anthropic.com)
- [Stripe account](https://stripe.com)

## Local Development

### 1. Clone and install

```bash
git clone https://github.com/taku629/claude-review-saas.git
cd claude-review-saas
npm install
```

### 2. Configure environment variables

```bash
cp .env.example .env.local
# Edit .env.local with your values (see Environment Variables section)
```

### 3. Set up the database

```bash
npx prisma db push       # Create tables from schema
npx prisma generate      # Generate Prisma client
```

### 4. Run the dev server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### 5. Expose webhooks locally (for GitHub App testing)

Use [ngrok](https://ngrok.com) or [smee.io](https://smee.io) to forward GitHub webhooks to your local server:

```bash
npx smee-client --url https://smee.io/YOUR_CHANNEL --path /api/webhook/github --port 3000
```

Set your GitHub App's webhook URL to the smee.io URL.

## Environment Variables

| Variable | Required | Description |
|---|---|---|
| `DATABASE_URL` | ✓ | PostgreSQL connection string |
| `NEXTAUTH_URL` | ✓ | Full public URL of your app (e.g. `https://yourapp.com`) |
| `NEXTAUTH_SECRET` | ✓ | Random secret string (`openssl rand -base64 32`) |
| `GITHUB_ID` | ✓ | GitHub OAuth App Client ID |
| `GITHUB_SECRET` | ✓ | GitHub OAuth App Client Secret |
| `GITHUB_APP_ID` | ✓ | GitHub App ID (numeric) |
| `GITHUB_APP_PRIVATE_KEY` | ✓ | RSA private key for GitHub App (newlines as `\n`) |
| `GITHUB_WEBHOOK_SECRET` | ✓ | Random string set in GitHub App webhook config |
| `GITHUB_APP_SLUG` | ✓ | Slug of your GitHub App (for install link in dashboard) |
| `ANTHROPIC_API_KEY` | ✓ | Anthropic API key |
| `STRIPE_SECRET_KEY` | ✓ | Stripe secret key (`sk_test_...` or `sk_live_...`) |
| `STRIPE_WEBHOOK_SECRET` | ✓ | Stripe webhook signing secret (`whsec_...`) |
| `STRIPE_PRO_PRICE_ID` | ✓ | Stripe Price ID for Pro plan |
| `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` | ✓ | Stripe publishable key (`pk_test_...`) |

## GitHub App Setup

1. Go to **GitHub → Settings → Developer settings → GitHub Apps → New GitHub App**
2. Set:
   - **Webhook URL**: `https://yourapp.com/api/webhook/github`
   - **Webhook secret**: a random string (set as `GITHUB_WEBHOOK_SECRET`)
   - **Permissions**:
     - Repository: Pull requests → Read & Write (to post comments)
     - Repository: Contents → Read (to fetch diffs)
   - **Subscribe to events**: Pull request, Installation
3. Generate a private key and download it
4. Set `GITHUB_APP_PRIVATE_KEY` in your env — replace newlines with `\n`:
   ```bash
   awk 'NF {sub(/\r/, ""); printf "%s\\n",$0;}' private-key.pem
   ```
5. Install the app on your repositories

## Stripe Setup

1. Create a product "Claude Review Pro" in the [Stripe Dashboard](https://dashboard.stripe.com/products)
2. Add a recurring price: **$19/month**
3. Copy the **Price ID** (`price_...`) → set as `STRIPE_PRO_PRICE_ID`
4. Set up a webhook endpoint pointing to `https://yourapp.com/api/stripe/webhook`
   - Events to listen for: `checkout.session.completed`, `customer.subscription.updated`, `customer.subscription.deleted`
5. Copy the **Signing secret** (`whsec_...`) → set as `STRIPE_WEBHOOK_SECRET`

For local Stripe webhook testing:
```bash
stripe listen --forward-to localhost:3000/api/stripe/webhook
```

## Deployment

### Vercel + Supabase (recommended)

**Database (Supabase)**:
1. Create a project at [supabase.com](https://supabase.com)
2. Copy the **Session mode** connection string from Settings → Database → Connection string
3. Set as `DATABASE_URL`

**App (Vercel)**:
1. Push to GitHub and import the repo at [vercel.com/new](https://vercel.com/new)
2. Add all environment variables in the Vercel dashboard
3. Deploy

After deployment, run the database migration:
```bash
DATABASE_URL="your-production-url" npx prisma db push
```

### Railway

```bash
railway init
railway add postgresql
railway up
railway variables set DATABASE_URL=$(railway variables get DATABASE_URL)
# Set remaining env vars in Railway dashboard
```

### Docker (self-hosted)

```dockerfile
FROM node:20-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --only=production
COPY . .
RUN npx prisma generate && npm run build
EXPOSE 3000
CMD ["npm", "start"]
```

## API Routes

| Route | Method | Description |
|---|---|---|
| `/api/auth/[...nextauth]` | GET/POST | NextAuth.js authentication handlers |
| `/api/webhook/github` | POST | Receives GitHub App webhook events |
| `/api/stripe/checkout` | POST | Creates Stripe checkout session (requires auth) |
| `/api/stripe/portal` | POST | Opens Stripe billing portal (requires auth) |
| `/api/stripe/webhook` | POST | Receives Stripe subscription events |

## Database Schema

See [`prisma/schema.prisma`](./prisma/schema.prisma) for the full schema.

Key models:
- **User** — GitHub OAuth users
- **Subscription** — Stripe subscription state per user
- **Review** — Record of each AI code review
- **Installation** — GitHub App installations

## Scripts

```bash
npm run dev          # Start development server
npm run build        # Production build
npm run start        # Start production server
npm run lint         # ESLint
npm run db:push      # Sync schema to database (no migration files)
npm run db:migrate   # Create migration files and apply
npm run db:generate  # Regenerate Prisma client
npm run db:studio    # Open Prisma Studio GUI
```

## License

MIT
