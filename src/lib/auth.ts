import { betterAuth } from "better-auth";
import { APIError, createAuthMiddleware } from "better-auth/api";
import { jwt } from "better-auth/plugins";
import { mongodbAdapter } from "@better-auth/mongo-adapter";
import { getAuthDatabase, getAuthMongoClient } from "../config/mongodb";
import { getAuthJwtConfig, resolveGoogleOAuthConfig } from "./auth-config";
import {
  AuthPolicyError,
  EMAIL_SIGNUP_PATH,
  applyUserCreatePolicy,
  applyUserUpdatePolicy,
  buildSanitizedSignupBody,
  type UserRecord,
} from "./auth-policy";
import { MAX_PASSWORD_LENGTH, MIN_PASSWORD_LENGTH } from "./auth-validation";
import { deliverResetPasswordEmail } from "./reset-email";
import { readAuthServerEnv } from "./server-env";

/**
 * BetterAuth runs inside the Next.js server runtime (not Express).
 *
 * It shares the application's MongoDB deployment and its existing `users`
 * collection, while Express verifies the JWTs it issues through the public
 * JWKS endpoint. This module imports server-only environment/config modules
 * and must never be imported from client components or browser bundles.
 */

const serverEnv = readAuthServerEnv();
const jwtConfig = getAuthJwtConfig(serverEnv);
const googleConfig = resolveGoogleOAuthConfig(serverEnv);

if (!googleConfig.enabled) {
  // Key names only - never log credential values.
  console.warn(
    `[auth] Google OAuth is disabled because ${googleConfig.missing.join(
      " and ",
    )} ${googleConfig.missing.length === 1 ? "is" : "are"} not set. Email/password authentication remains available.`,
  );
}

function toApiError(error: unknown): unknown {
  if (!(error instanceof AuthPolicyError)) return error;
  const status =
    error.code === "PRIVILEGE_FIELD_UPDATE_FORBIDDEN" ? "FORBIDDEN" : "BAD_REQUEST";
  return new APIError(status, { message: error.message, code: error.code });
}

export const auth = betterAuth({
  appName: "KrishiHaat",
  baseURL: serverEnv.BETTER_AUTH_URL,
  secret: serverEnv.BETTER_AUTH_SECRET,
  trustedOrigins: [new URL(serverEnv.BETTER_AUTH_URL).origin],

  // `client` enables MongoDB transactions for auth operations that need them.
  // MongoDB Atlas / replica-set deployments support this; a standalone local
  // server needs a single-node replica set (documented in docs/auth.md).
  database: mongodbAdapter(getAuthDatabase(), { client: getAuthMongoClient() }),

  emailAndPassword: {
    enabled: true,
    minPasswordLength: MIN_PASSWORD_LENGTH,
    maxPasswordLength: MAX_PASSWORD_LENGTH,
    autoSignIn: true,
    // Reset links are single-use and expire in 30 minutes, matching the copy
    // shown on /reset-password.
    resetPasswordTokenExpiresIn: 30 * 60,
    // Without this callback BetterAuth rejects every reset request with
    // "Reset password isn't enabled". Delivery uses Resend when
    // RESEND_API_KEY is set, falls back to a dev-only local inbox, and fails
    // loudly in production without a key (see reset-email.ts).
    sendResetPassword: async ({ user, url }) => {
      await deliverResetPasswordEmail({ to: user.email, url });
    },
  },

  user: {
    // Exact collection name shared with the Express/Mongoose User model.
    modelName: "users",
    additionalFields: {
      // Input is accepted so registration can choose user/operator; hooks below
      // validate and coerce it, and database hooks enforce it again.
      role: { type: "string", required: false, defaultValue: "user", input: true },
      phone: { type: "string", required: false, input: true },
      district: { type: "string", required: false, input: true },
      address: { type: "string", required: false, input: true },
      farmName: { type: "string", required: false, input: true },
      // Never accepted from public input. Registration/OAuth creation forces
      // false; profile updates that try to set it are rejected.
      isVerified: { type: "boolean", required: false, defaultValue: false, input: false },
    },
  },

  ...(googleConfig.enabled && googleConfig.clientId && googleConfig.clientSecret
    ? {
        socialProviders: {
          google: {
            clientId: googleConfig.clientId,
            clientSecret: googleConfig.clientSecret,
            // Google redirects to ${BETTER_AUTH_URL}/api/auth/callback/google.
            // Google-created accounts are always unverified normal users.
            mapProfileToUser: () => ({ role: "user", isVerified: false }),
          },
        },
      }
    : {}),

  hooks: {
    before: createAuthMiddleware(async (ctx) => {
      if (ctx.path === "/update-user") {
        const body = ctx.body;
        if (
          typeof body === "object" &&
          body !== null &&
          !Array.isArray(body) &&
          (Object.prototype.hasOwnProperty.call(body, "role") ||
            Object.prototype.hasOwnProperty.call(body, "isVerified"))
        ) {
          throw new APIError("FORBIDDEN", {
            message: "Role and verification status cannot be changed through profile updates.",
            code: "PRIVILEGE_FIELD_UPDATE_FORBIDDEN",
          });
        }
        return;
      }

      if (ctx.path !== EMAIL_SIGNUP_PATH) return;

      const body = ctx.body;
      if (typeof body !== "object" || body === null || Array.isArray(body)) {
        throw new APIError("BAD_REQUEST", {
          message: "Registration details are required.",
          code: "INVALID_REGISTRATION_INPUT",
        });
      }

      try {
        const sanitized = buildSanitizedSignupBody(body as UserRecord);
        // BetterAuth merges `{ context: { body } }` returned from a before hook
        // into the original request body with defu (original keys survive if
        // omitted). Mutate the shared body object in place so disallowed keys
        // such as `isVerified`, `emailVerified`, `id` or a user-role `farmName`
        // are truly stripped before the sign-up handler runs.
        const original = body as UserRecord;
        for (const key of Object.keys(original)) {
          if (!Object.prototype.hasOwnProperty.call(sanitized, key)) {
            delete original[key];
          }
        }
        Object.assign(original, sanitized);
        return { context: { body: original } };
      } catch (error) {
        throw toApiError(error);
      }
    }),
  },

  databaseHooks: {
    user: {
      create: {
        before: async (user, context) => {
          try {
            const data = applyUserCreatePolicy(
              user as UserRecord,
              context?.path,
            );
            return { data };
          } catch (error) {
            throw toApiError(error);
          }
        },
      },
      update: {
        before: async (user) => {
          try {
            const data = applyUserUpdatePolicy(user as UserRecord);
            return { data };
          } catch (error) {
            throw toApiError(error);
          }
        },
      },
    },
  },

  plugins: [
    jwt({
      jwt: {
        issuer: jwtConfig.issuer,
        audience: jwtConfig.audience,
        expirationTime: jwtConfig.expirationTime,
        // Keep access tokens minimal: stable subject/id, email, role, status.
        // The endpoint adds `sub`; signJWT adds iat, exp, iss and aud.
        definePayload: ({ user }) => ({
          id: user.id,
          email: user.email,
          role: user.role,
          isVerified: user.isVerified,
        }),
      },
      jwks: {
        keyPairConfig: { alg: "EdDSA", crv: "Ed25519" },
      },
    }),
  ],
});

export type Auth = typeof auth;
