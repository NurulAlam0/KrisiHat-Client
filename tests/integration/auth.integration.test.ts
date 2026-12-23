import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { randomBytes } from "node:crypto";
import { ObjectId } from "mongodb";
import { getMongoDatabaseNameFromUri } from "../../src/lib/server-env";

/**
 * OPTIONAL real-database BetterAuth integration test.
 *
 * It runs only when MONGODB_TEST_URI points at a disposable MongoDB replica
 * set (BetterAuth's adapter is configured with MongoDB transactions) and
 * The database name in MONGODB_TEST_URI must end in `_test`. Never point this
 * at production or shared data: the test creates and removes its own
 * documents, and uses a dedicated test-only BETTER_AUTH_SECRET.
 *
 * server/.env credentials are never used: MongoDB and auth environment
 * variables are set here before the auth modules are imported, and dotenv
 * never overrides pre-set process variables.
 */
const rawTestUri = process.env.MONGODB_TEST_URI?.trim() ?? "";
const testDbName = getMongoDatabaseNameFromUri(rawTestUri);
const skip =
  rawTestUri === ""
    ? "MONGODB_TEST_URI is not set; optional BetterAuth database integration test skipped."
    : testDbName === undefined || !/^[A-Za-z0-9_-]+_test[A-Za-z0-9_-]*$/.test(testDbName)
      ? "MONGODB_TEST_URI must include a dedicated database name ending in _test."
      : false;

const APP_URL = "http://localhost:3000";
const runId = randomBytes(6).toString("hex");
const emailFor = (label: string) => `${label}-${runId}@example.test`;
const NORMAL_EMAIL = emailFor("user");
const NORMAL_PASSWORD = "UserPass1";
const OPERATOR_EMAIL = emailFor("operator");
const OPERATOR_PASSWORD = "Operator1";
const GOOGLE_EMAIL = emailFor("google");

type JsonObject = Record<string, unknown>;

interface AuthCallOptions {
  readonly method?: "GET" | "POST";
  readonly body?: unknown;
  readonly jar?: CookieJar;
  readonly headers?: Record<string, string>;
  readonly cookieHeader?: string;
  readonly origin?: boolean;
}

interface AuthCallResult {
  readonly status: number;
  readonly data: JsonObject | null;
  readonly text: string;
  readonly headers: Headers;
  readonly setCookies: readonly string[];
}

class CookieJar {
  private readonly cookies = new Map<string, string>();

  apply(setCookies: readonly string[]): void {
    for (const setCookie of setCookies) {
      const pair = setCookie.split(";", 1)[0] ?? "";
      const separator = pair.indexOf("=");
      if (separator <= 0) continue;
      const name = pair.slice(0, separator).trim();
      const value = pair.slice(separator + 1).trim();
      const expired = /max-age\s*=\s*0\b/i.test(setCookie) || value === "";
      if (expired) this.cookies.delete(name);
      else this.cookies.set(name, value);
    }
  }

  header(): string {
    return [...this.cookies.entries()].map(([name, value]) => `${name}=${value}`).join("; ");
  }

  hasSessionCookie(): boolean {
    return [...this.cookies.keys()].some((name) => name.includes("session_token"));
  }
}

function decodeJwtPart(part: string): JsonObject {
  return JSON.parse(Buffer.from(part, "base64url").toString("utf8")) as JsonObject;
}

function asObject(value: unknown, label: string): JsonObject {
  assert.ok(typeof value === "object" && value !== null && !Array.isArray(value), label);
  return value as JsonObject;
}

function errorText(result: AuthCallResult): string {
  return `status=${result.status} body=${result.text}`;
}

interface MongooseLeanUser {
  readonly _id: ObjectId;
  readonly name: string;
  readonly email: string;
  readonly emailVerified: boolean;
  readonly role: string;
  readonly phone?: string;
  readonly district?: string;
  readonly address?: string;
  readonly farmName?: string;
  readonly isVerified: boolean;
  readonly createdAt: Date;
  readonly updatedAt: Date;
  readonly password?: unknown;
}

interface MongooseUserModel {
  findOne(filter: Record<string, unknown>): { lean(): Promise<MongooseLeanUser | null> };
  readonly base: {
    connect(uri: string): Promise<unknown>;
    disconnect(): Promise<void>;
  };
}

interface ServerVerifier {
  verifyAuthToken(token: string): Promise<Record<string, unknown>>;
  verifyAuthorizationHeader(header: string): Promise<Record<string, unknown>>;
  AuthTokenError: new (...args: never[]) => Error & { code: string; statusCode: number };
}

test("BetterAuth integration: shared users collection, registration, login, JWT/JWKS and privilege policy", { skip }, async (t) => {
  // Configure every module before importing the server runtime.
  process.env.BETTER_AUTH_URL = APP_URL;
  process.env.BETTER_AUTH_SECRET = randomBytes(48).toString("base64");
  process.env.MONGODB_URI = rawTestUri;
  process.env.GOOGLE_CLIENT_ID = "";
  process.env.GOOGLE_CLIENT_SECRET = "";

  type RouteHandler = (request: Request) => Promise<Response>;
  const route = (await import("../../src/app/api/auth/[...all]/route")) as {
    GET: RouteHandler;
    POST: RouteHandler;
    runtime: string;
  };
  const { auth } = await import("../../src/lib/auth");
  const { getAuthDatabase, closeAuthDatabase } = await import("../../src/config/mongodb");

  const db = getAuthDatabase();

  // The Express/Mongoose User model from the existing server package.
  const userModelUrl = new URL("../../../server/src/modules/users/user.model.ts", import.meta.url).href;
  const { UserModel } = (await import(userModelUrl)) as { UserModel: MongooseUserModel };
  await UserModel.base.connect(rawTestUri);

  async function authCall(path: string, options: AuthCallOptions = {}): Promise<AuthCallResult> {
    const method = options.method ?? (options.body === undefined ? "GET" : "POST");
    const headers = new Headers(options.headers);
    if (options.body !== undefined) headers.set("content-type", "application/json");
    if (method !== "GET" && options.origin !== false) headers.set("origin", APP_URL);
    const cookie = options.cookieHeader ?? options.jar?.header() ?? "";
    if (cookie !== "") headers.set("cookie", cookie);

    const request = new Request(`${APP_URL}/api/auth${path}`, {
      method,
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
    });
    const response = method === "GET" ? await route.GET(request) : await route.POST(request);
    const setCookies = response.headers.getSetCookie();
    options.jar?.apply(setCookies);

    const text = await response.text();
    let data: JsonObject | null = null;
    if (text !== "") {
      try {
        const parsed: unknown = JSON.parse(text);
        data = typeof parsed === "object" && parsed !== null && !Array.isArray(parsed)
          ? (parsed as JsonObject)
          : null;
      } catch {
        data = null;
      }
    }
    return { status: response.status, data, text, headers: response.headers, setCookies };
  }

  /**
   * Retries an auth call when BetterAuth's first write hits a transient
   * catalog-change conflict (index creation inside the MongoDB transaction on
   * a single-node replica set). BetterAuth caches index definitions after the
   * first attempt, so a subsequent write succeeds.
   */
  async function retryAuthCall(
    path: string,
    options: AuthCallOptions = {},
    retries = 3,
  ): Promise<AuthCallResult> {
    let last: AuthCallResult | undefined;
    for (let attempt = 0; attempt < retries; attempt += 1) {
      last = await authCall(path, options);
      if (last.status === 200) return last;
      if (last.status >= 500 || last.text.includes("FAILED_TO_CREATE_USER")) {
        await new Promise((resolve) => setTimeout(resolve, 200));
        continue;
      }
      return last;
    }
    return last ?? (await authCall(path, options));
  }

  const relay = createServer((request, response) => {
    void (async () => {
      try {
        if (request.url !== "/api/auth/jwks") {
          response.writeHead(404, { "content-type": "application/json" });
          response.end(JSON.stringify({ error: "not found" }));
          return;
        }
        const jwksResponse = await route.GET(new Request(`${APP_URL}/api/auth/jwks`));
        const payload = Buffer.from(await jwksResponse.arrayBuffer());
        response.writeHead(jwksResponse.status, { "content-type": "application/json" });
        response.end(payload);
      } catch {
        response.writeHead(502, { "content-type": "application/json" });
        response.end(JSON.stringify({ error: "relay failure" }));
      }
    })();
  });
  await new Promise<void>((resolve) => relay.listen(0, "127.0.0.1", resolve));
  const relayUrl = `http://127.0.0.1:${(relay.address() as AddressInfo).port}/api/auth/jwks`;

  // Express verification configuration: public JWKS only, no BetterAuth secret.
  process.env.BETTER_AUTH_JWKS_URL = relayUrl;
  process.env.BETTER_AUTH_AUDIENCE = APP_URL;
  process.env.BETTER_AUTH_ISSUER = APP_URL;
  const verifierUrl = new URL("../../../server/src/utils/verify-auth-token.ts", import.meta.url).href;
  const { verifyAuthToken, verifyAuthorizationHeader, AuthTokenError } = (await import(
    verifierUrl
  )) as ServerVerifier;

  try {
    await t.test("exports the Next.js route handlers and stays on the Node.js runtime", () => {
      assert.equal(route.runtime, "nodejs");
      assert.equal(typeof route.GET, "function");
      assert.equal(typeof route.POST, "function");
    });

    const normalJar = new CookieJar();
    let normalUserId = "";

    await t.test("normal User registration is sanitized, unverified and retrievable via existing Mongoose UserModel", async () => {
      const result = await retryAuthCall("/sign-up/email", {
        jar: normalJar,
        body: {
          name: "  Rahim   Uddin ",
          email: `  ${NORMAL_EMAIL.toUpperCase()} `,
          password: NORMAL_PASSWORD,
          phone: "01712345678",
          district: "dhaka",
          role: "user",
          farmName: "Should not persist for a normal user",
          address: "  House 7, Road 2  ",
          // Tampered privileged fields must be stripped by the server.
          isVerified: true,
          emailVerified: true,
          id: "attacker-chosen-id",
          _id: "attacker-chosen-id",
        },
      });
      assert.equal(result.status, 200, errorText(result));
      const user = asObject(result.data?.user, "sign-up response user");
      normalUserId = String(user.id);
      assert.match(normalUserId, /^[0-9a-f]{24}$/);
      assert.equal(user.name, "Rahim Uddin");
      assert.equal(user.email, NORMAL_EMAIL);
      assert.equal(user.role, "user");
      assert.equal(user.isVerified, false);
      assert.equal(user.emailVerified, false);
      assert.equal("farmName" in user, false, "normal users must not store a farm name");
      assert.equal("password" in user, false, "password must never be returned or stored on users");
      assert.equal(normalJar.hasSessionCookie(), true, "autoSignIn should issue a session cookie");

      const rawDoc = await db.collection("users").findOne({ email: NORMAL_EMAIL });
      assert.ok(rawDoc, "BetterAuth should insert into the existing users collection");
      assert.ok(rawDoc._id instanceof ObjectId, "BetterAuth IDs must remain native ObjectId-compatible");
      assert.equal(rawDoc._id.toString(), normalUserId);
      assert.equal(rawDoc.role, "user");
      assert.equal(rawDoc.isVerified, false);
      assert.equal(rawDoc.emailVerified, false);
      assert.equal(rawDoc.phone, "01712345678");
      assert.equal(rawDoc.district, "Dhaka");
      assert.equal(rawDoc.address, "House 7, Road 2");
      assert.equal("farmName" in rawDoc, false);
      assert.equal("password" in rawDoc, false);
      assert.equal(rawDoc.createdAt instanceof Date, true);
      assert.equal(rawDoc.updatedAt instanceof Date, true);

      // Existing Mongoose model must read the exact same document.
      const mongooseUser = await UserModel.findOne({ email: NORMAL_EMAIL }).lean();
      assert.ok(mongooseUser, "Mongoose UserModel should retrieve the BetterAuth-created user");
      // Mongoose is bundled with its own bson, so `_id` is a server-bson
      // ObjectId and cannot be `instanceof` the client's mongodb ObjectId.
      // Validate the value via its string form instead.
      assert.match(String(mongooseUser._id), /^[0-9a-f]{24}$/);
      assert.equal(mongooseUser._id.toString(), normalUserId);
      assert.equal(mongooseUser.email, NORMAL_EMAIL);
      assert.equal(mongooseUser.name, "Rahim Uddin");
      assert.equal(mongooseUser.role, "user");
      assert.equal(mongooseUser.isVerified, false);
      assert.equal(mongooseUser.phone, "01712345678");
      assert.equal(mongooseUser.district, "Dhaka");
      assert.equal(mongooseUser.address, "House 7, Road 2");
      assert.equal("farmName" in mongooseUser, false);
      assert.equal(mongooseUser.createdAt instanceof Date, true);

      // Secure credential storage lives in BetterAuth's account collection.
      // `userId` is stored as a hex string and `providerId` is `credential` for
      // email/password accounts, so query accordingly.
      const account = await db.collection("account").findOne({
        $or: [
          { userId: new ObjectId(normalUserId) },
          { userId: normalUserId },
        ],
        providerId: "credential",
      });
      assert.ok(account, `email/password account record should exist for ${normalUserId}`);
      assert.equal(account.providerId, "credential");
      assert.equal(typeof account.password, "string");
      assert.ok((account.password as string).length >= 32, "password must be stored as a secure hash");
      assert.notEqual(account.password, NORMAL_PASSWORD);
      assert.equal((account.password as string).includes(NORMAL_PASSWORD), false);
      assert.equal(result.text.includes(NORMAL_PASSWORD), false);
      assert.equal(result.text.includes(account.password as string), false);
    });

    await t.test("operator registration requires and stores farmName, staying unverified", async () => {
      const result = await authCall("/sign-up/email", {
        body: {
          name: "Karim Operator",
          email: OPERATOR_EMAIL,
          password: OPERATOR_PASSWORD,
          phone: "01812345678",
          district: "Rajshahi",
          role: "operator",
          farmName: "  Padma   Agro Farm ",
          isVerified: true,
          emailVerified: true,
        },
      });
      assert.equal(result.status, 200, errorText(result));
      const user = asObject(result.data?.user, "operator sign-up user");
      assert.equal(user.role, "operator");
      assert.equal(user.isVerified, false);
      assert.equal(user.emailVerified, false);
      assert.equal(user.farmName, "Padma Agro Farm");

      const rawDoc = await db.collection("users").findOne({ email: OPERATOR_EMAIL });
      assert.ok(rawDoc);
      assert.equal(rawDoc.role, "operator");
      assert.equal(rawDoc.farmName, "Padma Agro Farm");
      assert.equal(rawDoc.isVerified, false);
      assert.equal(rawDoc.emailVerified, false);
    });

    await t.test("admin and invalid role registration attempts are safely stored as normal users", async () => {
      for (const [label, role] of [
        ["admin", "admin"],
        ["invalidrole", "superadmin"],
        ["adminspace", " Admin "],
        ["objectrole", { $ne: null }],
      ] as const) {
        const email = emailFor(label);
        const result = await authCall("/sign-up/email", {
          body: {
            name: "Privilege Attempt",
            email,
            password: "Privilege1!",
            phone: "01912345678",
            district: "Khulna",
            role,
            farmName: "Attempted farm",
            isVerified: true,
          },
        });
        assert.equal(result.status, 200, `${label}: ${errorText(result)}`);
        const user = asObject(result.data?.user, `${label} user`);
        assert.equal(user.role, "user", label);
        assert.equal(user.isVerified, false, label);
        assert.equal("farmName" in user, false, label);
        const rawDoc = await db.collection("users").findOne({ email });
        assert.ok(rawDoc);
        assert.equal(rawDoc.role, "user", label);
        assert.equal(rawDoc.isVerified, false, label);
        assert.equal("farmName" in rawDoc, false, label);
      }
      const adminCount = await db.collection("users").countDocuments({ role: "admin", email: { $regex: runId } });
      assert.equal(adminCount, 0, "public registration must never create an admin");
    });

    await t.test("registration validation rejects bad input and missing operator farmName without echoing passwords", async () => {
      const validPassword = "ValidPass1";
      const cases: ReadonlyArray<{
        readonly label: string;
        readonly body: Record<string, unknown>;
        readonly field: RegExp;
      }> = [
        {
          label: "missing-operator-farm",
          body: { role: "operator" },
          field: /Farm or group name is required for Operator/,
        },
        {
          label: "blank-operator-farm",
          body: { role: "operator", farmName: "   " },
          field: /Farm or group name is required for Operator/,
        },
        {
          label: "invalid-district",
          body: { district: "Atlantis" },
          field: /64 districts of Bangladesh/,
        },
        {
          label: "invalid-email",
          body: { email: "not-an-email" },
          field: /valid email address/i,
        },
        {
          label: "invalid-password-lowercase",
          body: { password: "alllowercase1!" },
          field: /Password must be at least 6 characters/,
        },
        {
          label: "invalid-password-uppercase",
          body: { password: "ALLUPPERCASE1!" },
          field: /Password must be at least 6 characters/,
        },
        {
          label: "short-password",
          body: { password: "Ab1!" },
          field: /Password must be at least 6 characters/,
        },
        {
          label: "invalid-phone",
          body: { phone: "12345" },
          field: /Bangladesh mobile number/,
        },
        {
          label: "missing-phone",
          body: { phone: undefined },
          field: /Bangladesh phone number is required/,
        },
        {
          label: "missing-name",
          body: { name: " " },
          field: /Full name is required/,
        },
      ];

      let index = 0;
      for (const testCase of cases) {
        index += 1;
        const email = emailFor(`rejected-${index}`);
        const submittedPassword =
          typeof testCase.body.password === "string" ? testCase.body.password : validPassword;
        const result = await authCall("/sign-up/email", {
          body: {
            name: "Rejected User",
            email,
            password: validPassword,
            phone: "01712345678",
            district: "Dhaka",
            role: "user",
            ...testCase.body,
          },
        });
        assert.equal(result.status, 400, `${testCase.label}: ${errorText(result)}`);
        assert.match(result.text, testCase.field);
        assert.equal(result.text.includes(submittedPassword), false, `${testCase.label} echoed password`);
        if (testCase.label !== "invalid-email") {
          assert.equal(await db.collection("users").countDocuments({ email }), 0, testCase.label);
        }
      }
      assert.equal(await db.collection("users").countDocuments({ email: "not-an-email" }), 0);
    });

    await t.test("duplicate email registration is rejected without creating a second user", async () => {
      const first = await authCall("/sign-up/email", {
        body: {
          name: "Duplicate One",
          email: emailFor("duplicate"),
          password: "Duplicate1!",
          phone: "01712345678",
          district: "Dhaka",
          role: "user",
        },
      });
      assert.equal(first.status, 200, errorText(first));
      const email = emailFor("duplicate");

      for (const attemptedEmail of [email, email.toUpperCase()]) {
        const duplicate = await authCall("/sign-up/email", {
          body: {
            name: "Duplicate Two",
            email: attemptedEmail,
            password: "Duplicate2!",
            phone: "01812345678",
            district: "Khulna",
            role: "operator",
            farmName: "Second Farm",
          },
        });
        assert.ok(duplicate.status >= 400 && duplicate.status < 500, errorText(duplicate));
        assert.match(duplicate.text.toLowerCase(), /exist|duplicate|already/);
      }
      assert.equal(await db.collection("users").countDocuments({ email }), 1);
      const firstUser = asObject(first.data?.user, "first duplicate-test user");
      const firstUserId = String(firstUser.id);
      const account = await db.collection("account").findOne({
        $or: [
          { userId: new ObjectId(firstUserId) },
          { userId: firstUserId },
        ],
        providerId: "credential",
      });
      assert.ok(account);
      const accounts = await db.collection("account").countDocuments({
        $or: [
          { userId: new ObjectId(firstUserId) },
          { userId: firstUserId },
        ],
        providerId: "credential",
      });
      assert.equal(accounts, 1);
    });

    await t.test("login accepts only valid credentials for existing accounts", async () => {
      const wrongPassword = await authCall("/sign-in/email", {
        body: { email: NORMAL_EMAIL, password: "WrongPass1" },
      });
      assert.equal(wrongPassword.status, 401, errorText(wrongPassword));
      assert.equal(wrongPassword.setCookies.length, 0);

      const unknownAccount = await authCall("/sign-in/email", {
        body: { email: emailFor("nobody"), password: NORMAL_PASSWORD },
      });
      assert.equal(unknownAccount.status, 401, errorText(unknownAccount));
      assert.equal(unknownAccount.setCookies.length, 0);

      const loginJar = new CookieJar();
      const login = await authCall("/sign-in/email", {
        jar: loginJar,
        body: { email: NORMAL_EMAIL, password: NORMAL_PASSWORD },
      });
      assert.equal(login.status, 200, errorText(login));
      const user = asObject(login.data?.user, "login user");
      assert.equal(user.email, NORMAL_EMAIL);
      assert.equal(user.role, "user");
      assert.equal(user.isVerified, false);
      assert.equal(loginJar.hasSessionCookie(), true);
      assert.equal(login.text.includes(NORMAL_PASSWORD), false);
    });

    await t.test("session retrieval returns the signed-in user and null without a session", async () => {
      const anonymous = await authCall("/get-session");
      assert.equal(anonymous.status, 200, errorText(anonymous));
      assert.ok(anonymous.data === null || anonymous.data?.user === null, "anonymous session should be empty");

      const current = await authCall("/get-session", { jar: normalJar });
      assert.equal(current.status, 200, errorText(current));
      const user = asObject(current.data?.user, "session user");
      assert.equal(user.id, normalUserId);
      assert.equal(user.email, NORMAL_EMAIL);
      assert.equal(user.role, "user");
      assert.equal("password" in user, false);
    });

    let accessToken = "";
    let issuedAt = 0;
    let expiresAt = 0;

    await t.test("token and JWKS endpoints issue minimal EdDSA JWTs with public keys only", async () => {
      const anonymousToken = await authCall("/token");
      assert.equal(anonymousToken.status, 401, errorText(anonymousToken));

      const tokenResponse = await authCall("/token", { jar: normalJar });
      assert.equal(tokenResponse.status, 200, errorText(tokenResponse));
      accessToken = String(tokenResponse.data?.token ?? "");
      assert.match(accessToken, /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/);

      const parts = accessToken.split(".");
      assert.equal(parts.length, 3);
      const header = decodeJwtPart(parts[0] ?? "");
      const payload = decodeJwtPart(parts[1] ?? "");
      assert.equal(header.alg, "EdDSA");
      assert.equal(typeof header.kid, "string");
      assert.ok(header.typ === undefined || header.typ === "JWT");

      // Only the minimum required claims may be present.
      assert.deepEqual(Object.keys(payload).sort(), [
        "aud",
        "email",
        "exp",
        "iat",
        "id",
        "isVerified",
        "iss",
        "role",
        "sub",
      ]);
      assert.equal(payload.sub, normalUserId);
      assert.equal(payload.id, normalUserId);
      assert.equal(payload.email, NORMAL_EMAIL);
      assert.equal(payload.role, "user");
      assert.equal(payload.isVerified, false);
      assert.equal(payload.iss, APP_URL);
      assert.ok(payload.aud === APP_URL || (Array.isArray(payload.aud) && payload.aud.includes(APP_URL)));
      issuedAt = Number(payload.iat);
      expiresAt = Number(payload.exp);
      assert.equal(Number.isInteger(issuedAt), true);
      assert.equal(expiresAt - issuedAt, 15 * 60, "access tokens should expire after 15 minutes");

      const serializedPayload = JSON.stringify(payload);
      for (const forbidden of [
        NORMAL_PASSWORD,
        "phone",
        "district",
        "address",
        "farmName",
        "password",
        "session",
        "token",
        "01712345678",
      ]) {
        assert.equal(serializedPayload.includes(forbidden), false, `JWT payload included ${forbidden}`);
      }

      const jwksResponse = await authCall("/jwks");
      assert.equal(jwksResponse.status, 200, errorText(jwksResponse));
      const keys = jwksResponse.data?.keys;
      assert.ok(Array.isArray(keys) && keys.length >= 1, "JWKS should expose at least one signing key");
      const key = asObject(keys[0], "JWKS key");
      assert.equal(key.kty, "OKP");
      assert.equal(key.crv, "Ed25519");
      assert.equal(key.alg, "EdDSA");
      // `use` is optional in a JWKS; BetterAuth does not emit it by default.
      assert.ok(key.use === undefined || key.use === "sig");
      assert.equal(typeof key.kid, "string");
      assert.equal(key.kid, header.kid);
      assert.equal(typeof key.x, "string");
      assert.equal("d" in key, false, "JWKS must never expose the private key component");
      assert.equal(jwksResponse.text.includes(String(process.env.BETTER_AUTH_SECRET)), false);
    });

    await t.test("Express verifies the real BetterAuth token through remote JWKS", async () => {
      assert.notEqual(accessToken, "");
      const identity = await verifyAuthToken(accessToken);
      assert.deepEqual(identity, {
        id: normalUserId,
        subject: normalUserId,
        email: NORMAL_EMAIL,
        role: "user",
        isVerified: false,
        issuer: APP_URL,
        audience: APP_URL,
        issuedAt,
        expiresAt,
      });
      assert.equal(Object.isFrozen(identity), true);

      const viaHeader = await verifyAuthorizationHeader(`Bearer ${accessToken}`);
      assert.deepEqual(viaHeader, identity);

      // A token whose signature was altered must be rejected by the real verifier.
      const last = accessToken.at(-1) === "A" ? "B" : "A";
      const tampered = `${accessToken.slice(0, -1)}${last}`;
      await assert.rejects(
        () => verifyAuthToken(tampered),
        (error: unknown) => error instanceof AuthTokenError && error.code === "INVALID_SIGNATURE",
      );
    });

    await t.test("profile updates cannot tamper with role or isVerified", async () => {
      for (const tamperedBody of [
        { role: "admin" },
        { role: "user" },
        { isVerified: true },
        { isVerified: false },
        { name: "Changed Name", role: "admin" },
        { phone: "01812345678", isVerified: true },
      ]) {
        const result = await authCall("/update-user", { jar: normalJar, body: tamperedBody });
        assert.equal(result.status, 403, `${JSON.stringify(tamperedBody)}: ${errorText(result)}`);
        assert.equal(result.data?.code, "PRIVILEGE_FIELD_UPDATE_FORBIDDEN");
        assert.equal(result.text.includes(NORMAL_PASSWORD), false);
      }

      const unchanged = await db.collection("users").findOne({ _id: new ObjectId(normalUserId) });
      assert.ok(unchanged);
      assert.equal(unchanged.role, "user");
      assert.equal(unchanged.isVerified, false);
      assert.equal(unchanged.name, "Rahim Uddin");
      assert.equal(unchanged.phone, "01712345678");

      const invalidProfile = await authCall("/update-user", {
        jar: normalJar,
        body: { phone: "not-a-phone" },
      });
      assert.equal(invalidProfile.status, 400, errorText(invalidProfile));
      assert.equal(invalidProfile.text.includes(NORMAL_PASSWORD), false);

      const allowed = await authCall("/update-user", {
        jar: normalJar,
        body: {
          name: "  Rahim   Updated ",
          phone: "01812345678",
          district: "khulna",
          address: "  Holding 12, Road 3 ",
        },
      });
      assert.equal(allowed.status, 200, errorText(allowed));
      assert.equal(allowed.data?.status, true);

      const updated = await db.collection("users").findOne({ _id: new ObjectId(normalUserId) });
      assert.ok(updated);
      assert.equal(updated.name, "Rahim Updated");
      assert.equal(updated.phone, "01812345678");
      assert.equal(updated.district, "Khulna");
      assert.equal(updated.address, "Holding 12, Road 3");
      assert.equal(updated.role, "user");
      assert.equal(updated.isVerified, false);
      assert.equal(updated.emailVerified, false);

      const mongooseUser = await UserModel.findOne({ email: NORMAL_EMAIL }).lean();
      assert.ok(mongooseUser);
      assert.equal(mongooseUser.name, "Rahim Updated");
      assert.equal(mongooseUser.district, "Khulna");
      assert.equal(mongooseUser.role, "user");
    });

    await t.test("logout revokes the session and blocks further token retrieval", async () => {
      const oldCookie = normalJar.header();
      assert.notEqual(oldCookie, "");

      const logout = await authCall("/sign-out", { jar: normalJar, body: {} });
      assert.equal(logout.status, 200, errorText(logout));

      const afterLogout = await authCall("/get-session", { cookieHeader: oldCookie });
      assert.equal(afterLogout.status, 200, errorText(afterLogout));
      assert.ok(
        afterLogout.data === null || afterLogout.data?.user === null,
        "session must be invalid after logout",
      );

      const tokenAfterLogout = await authCall("/token", { cookieHeader: oldCookie });
      assert.equal(tokenAfterLogout.status, 401, errorText(tokenAfterLogout));
      assert.equal(tokenAfterLogout.text.includes(accessToken), false);

      const freshLogin = await authCall("/sign-in/email", {
        body: { email: NORMAL_EMAIL, password: NORMAL_PASSWORD },
      });
      assert.equal(freshLogin.status, 200, errorText(freshLogin));
    });

    await t.test("Google/OAuth-created users default to normal unverified users; provider is safely disabled without credentials", async () => {
      const providers = auth.options.socialProviders as Record<string, unknown> | undefined;
      assert.equal(providers?.google, undefined, "Google must not be enabled without real credentials");

      const context = await auth.$context;
      const created = await context.internalAdapter.createUser(
        {
          name: "Google User",
          email: GOOGLE_EMAIL,
          emailVerified: true,
          image: "https://lh3.googleusercontent.com/a/avatar",
          role: "operator",
          isVerified: true,
          phone: "01712345678",
          district: "Dhaka",
          address: "OAuth supplied address",
          farmName: "OAuth supplied farm",
        },
        {
          method: "oauth",
          oauth: { providerId: "google", profile: { sub: "google-test-subject" } },
        },
      );
      assert.equal(created.email, GOOGLE_EMAIL);
      assert.equal(created.role, "user");
      assert.equal(created.isVerified, false);
      assert.equal(created.emailVerified, true);
      assert.equal(created.image, "https://lh3.googleusercontent.com/a/avatar");

      const rawDoc = await db.collection("users").findOne({ email: GOOGLE_EMAIL });
      assert.ok(rawDoc);
      assert.ok(rawDoc._id instanceof ObjectId);
      assert.equal(rawDoc.role, "user");
      assert.equal(rawDoc.isVerified, false);
      assert.equal(rawDoc.emailVerified, true);
      for (const field of ["phone", "district", "address", "farmName"]) {
        assert.equal(field in rawDoc, false, `OAuth-created user should not receive ${field}`);
      }
      const mongooseUser = await UserModel.findOne({ email: GOOGLE_EMAIL }).lean();
      assert.ok(mongooseUser);
      assert.equal(mongooseUser.role, "user");
      assert.equal(mongooseUser.isVerified, false);
    });

    await t.test("uses the existing users collection only and adds no second application users collection", async () => {
      const collections = (await db.listCollections().toArray()).map((collection) => collection.name).sort();
      assert.ok(collections.includes("users"), "the shared users collection must exist");
      assert.equal(collections.includes("user"), false, "no singular BetterAuth `user` collection may exist");
      const userCollections = collections.filter((name) => /user/i.test(name));
      assert.deepEqual(userCollections, ["users"]);

      // BetterAuth support collections only; application collections are untouched.
      for (const support of ["account", "session", "jwks"]) {
        assert.ok(collections.includes(support), `expected BetterAuth support collection ${support}`);
      }
      for (const applicationCollection of ["crops", "batches", "orders", "payments"]) {
        assert.equal(collections.includes(applicationCollection), false, applicationCollection);
      }

      // Every BetterAuth-created test user lives in `users` with an ObjectId.
      const createdDocs = await db.collection("users").find({ email: { $regex: runId } }).toArray();
      assert.ok(createdDocs.length >= 4);
      for (const doc of createdDocs) {
        assert.ok(doc._id instanceof ObjectId);
        assert.equal(doc._id.toString(), String(doc._id));
      }

      // The existing Mongoose unique email index remains usable and consistent.
      const indexes = await db.collection("users").indexes();
      assert.ok(indexes.some((index) => index.name === "email_1" && index.unique === true));
    });
  } finally {
    try {
      const testUsers = await db
        .collection("users")
        .find({ email: { $regex: runId } })
        .project({ _id: 1 })
        .toArray();
      const ids = testUsers.map((doc) => doc._id);
      if (ids.length > 0) {
        await db.collection("session").deleteMany({ userId: { $in: ids } });
        await db.collection("account").deleteMany({ userId: { $in: ids } });
        await db.collection("users").deleteMany({ _id: { $in: ids } });
      }
    } catch {
      // Cleanup is best-effort on a disposable test database; never print credentials.
    }
    await closeAuthDatabase().catch(() => undefined);
    await UserModel.base.disconnect().catch(() => undefined);
    await new Promise<void>((resolve) => relay.close(() => resolve()));
  }
});
