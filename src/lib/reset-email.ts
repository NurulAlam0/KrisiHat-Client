/**
 * Password-reset link delivery for BetterAuth's `emailAndPassword.sendResetPassword`.
 *
 * Server-only: imported from `lib/auth.ts`, which runs in the Next.js server
 * runtime. The pure helpers at the top are unit-tested under Node.
 */

export interface ResetDeliveryEnv {
  readonly RESEND_API_KEY?: string;
  readonly EMAIL_FROM?: string;
  // Index signature so `process.env` can be passed directly.
  readonly [key: string]: string | undefined;
}

export type ResetDeliveryChannel = "resend" | "dev-inbox" | "unavailable";

/**
 * Chooses how a reset link leaves the system:
 * - `resend` — a Resend API key is configured, so the link is emailed.
 * - `dev-inbox` — local development without a key: the link is written to
 *   `.dev-reset-inbox.log` (gitignored) and printed to the server console so
 *   the flow stays completable without an email provider.
 * - `unavailable` — production without a key: delivery must fail loudly
 *   instead of pretending an email was sent.
 */
export function resolveResetDelivery(
  env: ResetDeliveryEnv,
  nodeEnv: string,
): ResetDeliveryChannel {
  if (env.RESEND_API_KEY && env.RESEND_API_KEY.trim() !== "") return "resend";
  return nodeEnv === "production" ? "unavailable" : "dev-inbox";
}

export interface ResetEmail {
  readonly from: string;
  readonly to: readonly string[];
  readonly subject: string;
  readonly text: string;
  readonly html: string;
}

const DEFAULT_SENDER = "KrishiHaat <onboarding@resend.dev>";

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

/** Builds the Resend-shaped message for a reset link (pure, testable). */
export function buildResetEmail(
  input: { readonly to: string; readonly url: string },
  env: ResetDeliveryEnv = {},
): ResetEmail {
  const { to, url } = input;
  const from = env.EMAIL_FROM && env.EMAIL_FROM.trim() !== ""
    ? env.EMAIL_FROM.trim()
    : DEFAULT_SENDER;
  const text = [
    "Someone requested a password reset for your KrishiHaat account.",
    "",
    "Open this link within 30 minutes to choose a new password (the link works once):",
    url,
    "",
    "If this wasn't you, you can ignore this email — your password stays unchanged.",
  ].join("\n");
  const html = [
    "<p>Someone requested a password reset for your KrishiHaat account.</p>",
    `<p><a href="${escapeHtml(url)}">Reset your password</a> (valid for 30 minutes, single use).</p>`,
    "<p>If this wasn't you, you can ignore this email &mdash; your password stays unchanged.</p>",
  ].join("");
  return { from, to: [to], subject: "Reset your KrishiHaat password", text, html };
}

export interface ResetDeliveryInput {
  readonly to: string;
  readonly url: string;
}

async function sendViaResend(email: ResetEmail, apiKey: string): Promise<void> {
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(email),
  });
  if (!response.ok) {
    // Status only — never echo API keys or provider response bodies.
    throw new Error(`Password reset email delivery failed (Resend status ${response.status}).`);
  }
}

/**
 * Delivers one reset link. Throws when no delivery channel is available so
 * the failure is visible in server logs instead of silently swallowed.
 */
export async function deliverResetPasswordEmail(
  input: ResetDeliveryInput,
  env: ResetDeliveryEnv = process.env,
  nodeEnv: string = process.env.NODE_ENV ?? "development",
): Promise<void> {
  const channel = resolveResetDelivery(env, nodeEnv);
  const email = buildResetEmail(input, env);

  if (channel === "resend") {
    try {
      await sendViaResend(email, env.RESEND_API_KEY as string);
      console.log(`[auth] Password reset link emailed to ${input.to}.`);
      return;
    } catch {
      // Resend delivery failed; fall back to dev inbox in non-production so the
      // reset flow stays completable without a working email provider.
      if (nodeEnv !== "production") {
        console.warn(
          `[auth] Resend delivery failed for ${input.to}; falling back to dev inbox.`,
        );
      } else {
        throw new Error(
          "Password reset email delivery failed: Resend is unavailable.",
        );
      }
    }
  }

  if (channel === "unavailable") {
    throw new Error(
      "Password reset delivery is not configured: set RESEND_API_KEY before enabling reset emails in production.",
    );
  }

  // Development fallback: keep the flow usable without an email provider.
  const { appendFileSync } = await import("node:fs");
  const path = await import("node:path");
  const inbox = path.join(process.cwd(), ".dev-reset-inbox.log");
  const entry = [
    `[${new Date().toISOString()}] Password reset for ${input.to}`,
    input.url,
    "",
  ].join("\n");
  appendFileSync(inbox, entry, { encoding: "utf8" });
  console.warn(
    `[auth] DEV password reset for ${input.to} — link appended to ${inbox}\n${input.url}`,
  );
}
