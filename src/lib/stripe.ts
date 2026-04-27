import Stripe from "stripe";

export const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
  apiVersion: "2025-03-31.basil",
  typescript: true,
});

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
