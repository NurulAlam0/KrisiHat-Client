import {
  MIN_PASSWORD_LENGTH,
  RegistrationValidationError,
  isValidPassword,
  validateProfileUpdate,
  validateRegistrationProfile,
} from "./auth-validation";

/**
 * Pure security policies applied at BetterAuth's server boundaries.
 *
 * The same functions back both the endpoint `hooks.before` (which rejects or
 * sanitizes HTTP input) and the `databaseHooks` (defense in depth against any
 * other caller of the auth API). Keeping them pure makes the privilege rules
 * directly unit-testable without a database.
 */

export const EMAIL_SIGNUP_PATH = "/sign-up/email";
export const EMAIL_PASSWORD_REGISTRATION_SOURCE = "email-password";

export type AuthPolicyErrorCode =
  | "INVALID_REGISTRATION_INPUT"
  | "PRIVILEGE_FIELD_UPDATE_FORBIDDEN"
  | "INVALID_PROFILE_UPDATE";

export class AuthPolicyError extends Error {
  readonly code: AuthPolicyErrorCode;
  readonly field: string | undefined;

  constructor(code: AuthPolicyErrorCode, message: string, field?: string) {
    super(message);
    this.name = "AuthPolicyError";
    this.code = code;
    this.field = field;
  }
}

export type UserRecord = Record<string, unknown>;

function hasOwn(record: UserRecord, key: string): boolean {
  return Object.prototype.hasOwnProperty.call(record, key);
}

/**
 * Field names that public email/password registration owns and OAuth/Google
 * provisioning must never set.
 */
export const REGISTRATION_ONLY_PROFILE_FIELDS = [
  "phone",
  "district",
  "address",
  "farmName",
] as const;

/**
 * Policy for every user document created by BetterAuth.
 *
 * - Public email/password registration (`contextPath === "/sign-up/email"`):
 *   validate the allowlisted fields again, coerce any role other than
 *   `user`/`operator` to `user`, require a farm name for operators and force
 *   `isVerified` to `false`.
 * - Any other creation path (Google OAuth, provisioning): always force
 *   `role: "user"` and `isVerified: false`, and reject attempts to seed the
 *   email-registration profile fields (phone, district, address, farmName).
 *   Google's provider mapping only contributes name/email/image, so a real
 *   OAuth account never carries those fields.
 */
export function applyUserCreatePolicy(user: UserRecord, contextPath?: string): UserRecord {
  if (contextPath === EMAIL_SIGNUP_PATH) {
    try {
      const validated = validateRegistrationProfile({
        name: user.name,
        email: user.email,
        phone: user.phone,
        district: user.district,
        role: user.role,
        farmName: user.farmName,
        address: user.address,
      });
      const next: UserRecord = {
        ...user,
        name: validated.name,
        email: validated.email,
        phone: validated.phone,
        district: validated.district,
        role: validated.role,
        isVerified: false,
        // Email ownership is never granted by public registration.
        emailVerified: false,
      };
      if (validated.farmName !== undefined) {
        next.farmName = validated.farmName;
      } else {
        delete next.farmName;
      }
      if (validated.address !== undefined) {
        next.address = validated.address;
      } else {
        delete next.address;
      }
      return next;
    } catch (error) {
      if (error instanceof RegistrationValidationError) {
        throw new AuthPolicyError("INVALID_REGISTRATION_INPUT", error.message, error.field);
      }
      throw error;
    }
  }

  // OAuth-created accounts must never carry email-registration profile fields.
  // Reject attempts to seed them, then truly delete the keys (setting
  // `undefined` leaves the key present, which `in` checks and spread merges
  // would still see).
  for (const field of REGISTRATION_ONLY_PROFILE_FIELDS) {
    if (hasOwn(user, field)) {
      throw new AuthPolicyError(
        "INVALID_REGISTRATION_INPUT",
        `${field} is not set during OAuth account creation.`,
        field,
      );
    }
  }

  const next: UserRecord = {
    ...user,
    role: "user",
    isVerified: false,
  };
  for (const field of REGISTRATION_ONLY_PROFILE_FIELDS) {
    delete next[field];
  }
  return next;
}

/**
 * Policy for every user document updated through BetterAuth.
 *
 * Privilege/verification fields are never editable through profile flows:
 * any attempt to update `role` or `isVerified` is rejected. Other profile
 * fields are validated when present. Non-profile keys are left untouched so
 * BetterAuth's own account/email verification flows continue to work.
 */
export function applyUserUpdatePolicy(data: UserRecord): UserRecord {
  if (hasOwn(data, "role") || hasOwn(data, "isVerified")) {
    throw new AuthPolicyError(
      "PRIVILEGE_FIELD_UPDATE_FORBIDDEN",
      "Role and verification status cannot be changed through profile updates.",
    );
  }

  const hasProfileField =
    hasOwn(data, "name") ||
    hasOwn(data, "phone") ||
    hasOwn(data, "district") ||
    hasOwn(data, "address") ||
    hasOwn(data, "farmName");
  if (!hasProfileField) return { ...data };

  try {
    const validated = validateProfileUpdate({
      name: data.name,
      phone: data.phone,
      district: data.district,
      address: data.address,
      farmName: data.farmName,
    });
    const next: UserRecord = { ...data };
    if (validated.name !== undefined) next.name = validated.name;
    if (validated.phone !== undefined) next.phone = validated.phone;
    if (validated.district !== undefined) next.district = validated.district;
    if (validated.address !== undefined) next.address = validated.address;
    if (validated.farmName !== undefined) next.farmName = validated.farmName;
    return next;
  } catch (error) {
    if (error instanceof RegistrationValidationError) {
      throw new AuthPolicyError("INVALID_PROFILE_UPDATE", error.message, error.field);
    }
    throw error;
  }
}

/**
 * Builds the exact request body forwarded to BetterAuth's `/sign-up/email`
 * endpoint after validation. Only allowlisted keys survive, so injected
 * `isVerified`, `emailVerified`, `id`, etc. never reach the core handler.
 */
export function buildSanitizedSignupBody(body: UserRecord): UserRecord {
  try {
    const profile = validateRegistrationProfile({
      name: body.name,
      email: body.email,
      phone: body.phone,
      district: body.district,
      role: body.role,
      farmName: body.farmName,
      address: body.address,
    });
    const password = body.password;
    if (typeof password !== "string" || !isValidPassword(password)) {
      throw new RegistrationValidationError(
        "password",
        `Password must be ${MIN_PASSWORD_LENGTH}-128 characters and include uppercase, lowercase, number, and special character.`,
      );
    }
    const sanitized: UserRecord = {
      name: profile.name,
      email: profile.email,
      password,
      phone: profile.phone,
      district: profile.district,
      role: profile.role,
    };
    if (profile.farmName !== undefined) sanitized.farmName = profile.farmName;
    if (profile.address !== undefined) sanitized.address = profile.address;
    return sanitized;
  } catch (error) {
    if (error instanceof RegistrationValidationError) {
      throw new AuthPolicyError("INVALID_REGISTRATION_INPUT", error.message, error.field);
    }
    throw error;
  }
}
