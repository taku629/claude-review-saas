import Stripe from "stripe";

let stripeClient: Stripe | null = null;

export function getStripe(): Stripe {
  if (stripeClient) {
    return stripeClient;
  }

  const secretKey = process.env.STRIPE_SECRET_KEY;
  if (!secretKey) {
    throw new Error("Missing STRIPE_SECRET_KEY");
  }

  stripeClient = new Stripe(secretKey, {
    apiVersion: "2025-02-24.acacia",
    typescript: true,
  });

  return stripeClient;
}

export const PLANS = {
  free: {
    name: "Free",
    reviewsPerMonth: 5,
    priceId: null,
  },
  pro: {
    name: "Pro",
    reviewsPerMonth: Infinity,
    priceId: process.env.STRIPE_PRO_PRICE_ID!,
  },
} as const;

export type PlanName = keyof typeof PLANS;
