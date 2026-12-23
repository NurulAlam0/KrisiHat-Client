/**
 * Browser-safe client environment.
 *
 * Only `NEXT_PUBLIC_*` variables belong here. Server secrets (MongoDB, JWT,
 * BetterAuth, Stripe secret/webhook keys, Gemini) must never be exposed to
 * the client bundle.
 */
export const clientEnv = {
  apiUrl: process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5000/api",
  stripePublishableKey: process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY ?? "",
} as const;
