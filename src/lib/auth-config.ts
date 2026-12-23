import type { AuthServerEnv } from "./server-env";

export const BETTER_AUTH_BASE_PATH = "/api/auth";
export const GOOGLE_OAUTH_CALLBACK_PATH = "/api/auth/callback/google";
export const AUTH_JWKS_PATH = "/api/auth/jwks";
export const AUTH_TOKEN_PATH = "/api/auth/token";

/** Short-lived access token for protected Express API requests. */
export const JWT_ACCESS_TOKEN_EXPIRATION = "15m";

export interface GoogleOAuthConfig {
  readonly enabled: boolean;
  readonly clientId?: string;
  readonly clientSecret?: string;
  readonly missing: readonly string[];
  readonly callbackUrl: string;
}

/**
 * Resolves the optional Google provider configuration.
 *
 * Google is enabled only when both credentials are present. If either is
 * missing, sign-in falls back to email/password only; the missing key names
 * are reported without their values.
 */
export function resolveGoogleOAuthConfig(
  env: Pick<AuthServerEnv, "BETTER_AUTH_URL" | "GOOGLE_CLIENT_ID" | "GOOGLE_CLIENT_SECRET">,
): GoogleOAuthConfig {
  const callbackUrl = `${env.BETTER_AUTH_URL}${GOOGLE_OAUTH_CALLBACK_PATH}`;
  const clientId = env.GOOGLE_CLIENT_ID ?? "";
  const clientSecret = env.GOOGLE_CLIENT_SECRET ?? "";

  if (clientId !== "" && clientSecret !== "") {
    return { enabled: true, clientId, clientSecret, missing: [], callbackUrl };
  }

  const missing: string[] = [];
  if (clientId === "") missing.push("GOOGLE_CLIENT_ID");
  if (clientSecret === "") missing.push("GOOGLE_CLIENT_SECRET");
  return { enabled: false, missing, callbackUrl };
}

export interface AuthJwtConfig {
  readonly issuer: string;
  readonly audience: string;
  readonly expirationTime: string;
}

/**
 * Predictable issuer/audience derived from the canonical BetterAuth app URL.
 * The Express verifier expects the same values through BETTER_AUTH_ISSUER and
 * BETTER_AUTH_AUDIENCE.
 */
export function getAuthJwtConfig(env: Pick<AuthServerEnv, "BETTER_AUTH_URL">): AuthJwtConfig {
  return {
    issuer: env.BETTER_AUTH_URL,
    audience: env.BETTER_AUTH_URL,
    expirationTime: JWT_ACCESS_TOKEN_EXPIRATION,
  };
}

export function getAuthJwksUrl(env: Pick<AuthServerEnv, "BETTER_AUTH_URL">): string {
  return `${env.BETTER_AUTH_URL}${AUTH_JWKS_PATH}`;
}
