import test from "node:test";
import assert from "node:assert/strict";
import {
  AUTH_JWKS_PATH,
  AUTH_TOKEN_PATH,
  BETTER_AUTH_BASE_PATH,
  GOOGLE_OAUTH_CALLBACK_PATH,
  JWT_ACCESS_TOKEN_EXPIRATION,
  getAuthJwksUrl,
  getAuthJwtConfig,
  resolveGoogleOAuthConfig,
} from "../../src/lib/auth-config";
import {
  AuthServerEnvError,
  DEFAULT_BETTER_AUTH_URL,
  MIN_BETTER_AUTH_SECRET_LENGTH,
  readAuthServerEnv,
} from "../../src/lib/server-env";

const VALID_SECRET = "test-only-secret-value-that-is-long-enough-123456";
const VALID_MONGO = "mongodb://127.0.0.1:27017/krishihat_test";

function validEnv(overrides: Record<string, string | undefined> = {}) {
  return {
    BETTER_AUTH_URL: "http://localhost:3000",
    BETTER_AUTH_SECRET: VALID_SECRET,
    MONGODB_URI: VALID_MONGO,
    GOOGLE_CLIENT_ID: "",
    GOOGLE_CLIENT_SECRET: "",
    ...overrides,
  };
}

function expectEnvError(source: Record<string, string | undefined>, expectedKey: string): AuthServerEnvError {
  let caught: unknown;
  try {
    readAuthServerEnv(source);
  } catch (error) {
    caught = error;
  }
  assert.ok(caught instanceof AuthServerEnvError);
  assert.ok(caught.keys.includes(expectedKey), `expected ${expectedKey} in ${caught.keys.join(",")}`);
  return caught;
}

test("auth config paths and token lifetime are stable", () => {
  assert.equal(BETTER_AUTH_BASE_PATH, "/api/auth");
  assert.equal(GOOGLE_OAUTH_CALLBACK_PATH, "/api/auth/callback/google");
  assert.equal(AUTH_JWKS_PATH, "/api/auth/jwks");
  assert.equal(AUTH_TOKEN_PATH, "/api/auth/token");
  assert.equal(JWT_ACCESS_TOKEN_EXPIRATION, "15m");
});

test("readAuthServerEnv parses a valid server environment and trims values", () => {
  const env = readAuthServerEnv({
    ...validEnv(),
    BETTER_AUTH_URL: " https://app.example.com/ ",
    MONGODB_URI: " mongodb://127.0.0.1:27017/krishihat_prod ",
    GOOGLE_CLIENT_ID: "  client-id-value ",
    GOOGLE_CLIENT_SECRET: "  client-secret-value ",
  });
  assert.equal(env.BETTER_AUTH_URL, "https://app.example.com");
  assert.equal(env.BETTER_AUTH_SECRET, VALID_SECRET);
  assert.equal(env.MONGODB_URI, "mongodb://127.0.0.1:27017/krishihat_prod");
  assert.equal("MONGODB_DB_NAME" in env, false);
  assert.equal(env.GOOGLE_CLIENT_ID, "client-id-value");
  assert.equal(env.GOOGLE_CLIENT_SECRET, "client-secret-value");
  assert.equal(Object.isFrozen(env), true);
});

test("readAuthServerEnv applies safe defaults for optional URLs", () => {
  const env = readAuthServerEnv({
    BETTER_AUTH_SECRET: VALID_SECRET,
    MONGODB_URI: "mongodb+srv://cluster.example.net/krishihat_dev",
    BETTER_AUTH_URL: "",
  });
  assert.equal(env.BETTER_AUTH_URL, DEFAULT_BETTER_AUTH_URL);
  assert.equal(env.GOOGLE_CLIENT_ID, undefined);
  assert.equal(env.GOOGLE_CLIENT_SECRET, undefined);
  assert.equal(MIN_BETTER_AUTH_SECRET_LENGTH, 32);
});

test("readAuthServerEnv rejects missing or weak secrets without leaking values", () => {
  const shortSecret = "too-short-secret-value";
  const missing = expectEnvError(validEnv({ BETTER_AUTH_SECRET: "" }), "BETTER_AUTH_SECRET");
  assert.equal(JSON.stringify(missing).includes("too-short"), false);

  const weak = expectEnvError(
    validEnv({ BETTER_AUTH_SECRET: `${shortSecret} ${"z".repeat(5)}` }),
    "BETTER_AUTH_SECRET",
  );
  assert.equal(weak.message.includes("too-short"), false);
  assert.equal(weak.message.includes("z".repeat(5)), false);
  // 31 characters is still rejected; 32 is accepted.
  expectEnvError(validEnv({ BETTER_AUTH_SECRET: "a".repeat(31) }), "BETTER_AUTH_SECRET");
  assert.equal(readAuthServerEnv(validEnv({ BETTER_AUTH_SECRET: "a".repeat(32) })).BETTER_AUTH_SECRET.length, 32);
});

test("readAuthServerEnv rejects unsafe or invalid URLs without echoing them", () => {
  for (const badUrl of [
    "ftp://example.com",
    "javascript:alert(1)",
    "https://user:url-secret@example.com",
    "https://example.com/?token=query-secret",
    "https://example.com/#fragment-secret",
    "not a url",
  ]) {
    const error = expectEnvError(validEnv({ BETTER_AUTH_URL: badUrl }), "BETTER_AUTH_URL");
    assert.equal(error.message.includes("url-secret"), false);
    assert.equal(error.message.includes("query-secret"), false);
    assert.equal(error.message.includes("fragment-secret"), false);
    assert.equal(error.message.includes(badUrl), false);
  }
});

test("readAuthServerEnv requires a valid MongoDB URI with a database path", () => {
  for (const badUri of [
    "",
    "http://localhost:27017",
    "mongodb://",
    "mongodb://localhost:27017",
    "mongodb://localhost:27017/",
    "mongodb://localhost:27017/bad%20name",
    "postgres://user:pass@host/db",
  ]) {
    const error = expectEnvError(validEnv({ MONGODB_URI: badUri }), "MONGODB_URI");
    assert.equal(error.message.includes("postgres"), false);
  }
  expectEnvError(
    validEnv({ BETTER_AUTH_SECRET: "", MONGODB_URI: "invalid" }),
    "BETTER_AUTH_SECRET",
  );
  const error = expectEnvError(
    validEnv({ BETTER_AUTH_SECRET: "", MONGODB_URI: "invalid" }),
    "MONGODB_URI",
  );
  assert.deepEqual([...error.keys].sort(), ["BETTER_AUTH_SECRET", "MONGODB_URI"]);
});

test("Google OAuth is disabled safely unless both credentials are configured", () => {
  const missingBoth = resolveGoogleOAuthConfig({
    BETTER_AUTH_URL: "https://krishihaat.example.com",
    GOOGLE_CLIENT_ID: undefined,
    GOOGLE_CLIENT_SECRET: undefined,
  });
  assert.equal(missingBoth.enabled, false);
  assert.deepEqual(missingBoth.missing, ["GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET"]);
  assert.equal(missingBoth.callbackUrl, "https://krishihaat.example.com/api/auth/callback/google");
  assert.equal("clientSecret" in missingBoth, false);
  assert.equal("clientId" in missingBoth, false);

  const missingSecret = resolveGoogleOAuthConfig({
    BETTER_AUTH_URL: "http://localhost:3000",
    GOOGLE_CLIENT_ID: "id-only",
    GOOGLE_CLIENT_SECRET: "",
  });
  assert.equal(missingSecret.enabled, false);
  assert.deepEqual(missingSecret.missing, ["GOOGLE_CLIENT_SECRET"]);
  assert.equal(missingSecret.clientSecret, undefined);
  assert.equal(missingSecret.callbackUrl, "http://localhost:3000/api/auth/callback/google");

  const missingId = resolveGoogleOAuthConfig({
    BETTER_AUTH_URL: "http://localhost:3000",
    GOOGLE_CLIENT_ID: "",
    GOOGLE_CLIENT_SECRET: "secret-only",
  });
  assert.equal(missingId.enabled, false);
  assert.deepEqual(missingId.missing, ["GOOGLE_CLIENT_ID"]);

  const enabled = resolveGoogleOAuthConfig({
    BETTER_AUTH_URL: "https://krishihaat.example.com",
    GOOGLE_CLIENT_ID: "google-client-id",
    GOOGLE_CLIENT_SECRET: "google-client-secret",
  });
  assert.equal(enabled.enabled, true);
  assert.deepEqual(enabled.missing, []);
  assert.equal(enabled.clientId, "google-client-id");
  assert.equal(enabled.clientSecret, "google-client-secret");
  assert.equal(enabled.callbackUrl, "https://krishihaat.example.com/api/auth/callback/google");
});

test("JWT issuer/audience and JWKS URL derive from the canonical BetterAuth URL", () => {
  const env = { BETTER_AUTH_URL: "https://krishihaat.example.com" };
  assert.deepEqual(getAuthJwtConfig(env), {
    issuer: "https://krishihaat.example.com",
    audience: "https://krishihaat.example.com",
    expirationTime: "15m",
  });
  assert.equal(getAuthJwksUrl(env), "https://krishihaat.example.com/api/auth/jwks");
  assert.equal(getAuthJwksUrl({ BETTER_AUTH_URL: "http://localhost:3000" }), "http://localhost:3000/api/auth/jwks");
});
