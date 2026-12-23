/**
 * Server-side environment for BetterAuth and its MongoDB adapter.
 *
 * This module is imported only from Next.js server code (auth configuration
 * and the MongoDB singleton). Never import it from a Client Component or a
 * module that is bundled for the browser: `BETTER_AUTH_SECRET`,
 * `GOOGLE_CLIENT_SECRET` and `MONGODB_URI` are server secrets.
 *
 * Validation errors name the offending key only. They never include a value,
 * URI, password or secret.
 */

export const DEFAULT_BETTER_AUTH_URL = "http://localhost:3000";
export const MIN_BETTER_AUTH_SECRET_LENGTH = 32;

const MONGO_URI_DATABASE_PATTERN =
  /^mongodb(?:\+srv)?:\/\/[^/?#]+\/([A-Za-z0-9_-]{1,63})(?:\?[^#]*)?$/;

export function getMongoDatabaseNameFromUri(uri: string): string | undefined {
  const normalized = uri.trim();
  if (normalized === "" || /\s/.test(normalized)) return undefined;
  return MONGO_URI_DATABASE_PATTERN.exec(normalized)?.[1];
}

export interface AuthServerEnv {
  readonly BETTER_AUTH_URL: string;
  readonly BETTER_AUTH_SECRET: string;
  readonly MONGODB_URI: string;
  readonly GOOGLE_CLIENT_ID: string | undefined;
  readonly GOOGLE_CLIENT_SECRET: string | undefined;
}

export type EnvSource = Readonly<Record<string, string | undefined>>;

export class AuthServerEnvError extends Error {
  readonly keys: readonly string[];

  constructor(keys: readonly string[]) {
    super(
      `Invalid authentication server configuration for: ${keys.join(", ")}. ` +
        "Check client/.env.example; values are intentionally not printed.",
    );
    this.name = "AuthServerEnvError";
    this.keys = [...keys];
  }
}

function read(source: EnvSource, key: string): string {
  return (source[key] ?? "").trim();
}

function parseHttpUrl(
  source: EnvSource,
  key: string,
  fallback: string | undefined,
  invalidKeys: string[],
): string {
  const raw = read(source, key);
  const candidate = raw === "" ? fallback : raw;
  if (candidate === undefined || candidate === "") {
    invalidKeys.push(key);
    return "";
  }
  try {
    const url = new URL(candidate);
    if (url.protocol !== "http:" && url.protocol !== "https:") {
      invalidKeys.push(key);
      return "";
    }
    if (url.username !== "" || url.password !== "" || url.search !== "" || url.hash !== "") {
      // Credentials, query strings and fragments do not belong in a public auth base URL.
      invalidKeys.push(key);
      return "";
    }
    return candidate.replace(/\/+$/, "");
  } catch {
    invalidKeys.push(key);
    return "";
  }
}

function parseMongoUri(source: EnvSource, invalidKeys: string[]): string {
  const value = read(source, "MONGODB_URI");
  if (value === "" || getMongoDatabaseNameFromUri(value) === undefined) {
    invalidKeys.push("MONGODB_URI");
    return "";
  }
  return value;
}

function parseSecret(source: EnvSource, invalidKeys: string[]): string {
  const value = read(source, "BETTER_AUTH_SECRET");
  if (value.length < MIN_BETTER_AUTH_SECRET_LENGTH) {
    invalidKeys.push("BETTER_AUTH_SECRET");
    return "";
  }
  return value;
}

/**
 * Reads and validates the server-only auth environment.
 * Google OAuth credentials are optional; an absent or incomplete pair simply
 * leaves Google sign-in disabled without breaking email/password auth.
 */
export function readAuthServerEnv(source: EnvSource = process.env): AuthServerEnv {
  const invalidKeys: string[] = [];

  const betterAuthUrl = parseHttpUrl(
    source,
    "BETTER_AUTH_URL",
    DEFAULT_BETTER_AUTH_URL,
    invalidKeys,
  );
  const betterAuthSecret = parseSecret(source, invalidKeys);
  const mongoUri = parseMongoUri(source, invalidKeys);

  const googleClientId = read(source, "GOOGLE_CLIENT_ID");
  const googleClientSecret = read(source, "GOOGLE_CLIENT_SECRET");

  if (invalidKeys.length > 0) {
    throw new AuthServerEnvError(invalidKeys);
  }

  return Object.freeze({
    BETTER_AUTH_URL: betterAuthUrl,
    BETTER_AUTH_SECRET: betterAuthSecret,
    MONGODB_URI: mongoUri,
    GOOGLE_CLIENT_ID: googleClientId === "" ? undefined : googleClientId,
    GOOGLE_CLIENT_SECRET: googleClientSecret === "" ? undefined : googleClientSecret,
  });
}
