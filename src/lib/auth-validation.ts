/**
 * Server-side registration and profile-input validation for BetterAuth.
 *
 * This module is pure (no database or framework imports) so the exact same
 * rules can be enforced in Next.js route hooks and verified by unit tests.
 */

export const PUBLIC_REGISTRATION_ROLES = ["user", "operator"] as const;
export type PublicRegistrationRole = (typeof PUBLIC_REGISTRATION_ROLES)[number];

export const ALL_USER_ROLES = ["user", "operator", "admin"] as const;
export type UserRole = (typeof ALL_USER_ROLES)[number];

export const MIN_PASSWORD_LENGTH = 8;
export const MAX_PASSWORD_LENGTH = 128;

/** All 64 districts of Bangladesh, grouped by division. */
export const BANGLADESH_DISTRICTS = [
  // Barishal Division (6)
  "Barguna",
  "Barishal",
  "Bhola",
  "Jhalokati",
  "Patuakhali",
  "Pirojpur",
  // Chattogram Division (11)
  "Bandarban",
  "Brahmanbaria",
  "Chandpur",
  "Chattogram",
  "Cox's Bazar",
  "Cumilla",
  "Feni",
  "Khagrachhari",
  "Lakshmipur",
  "Noakhali",
  "Rangamati",
  // Dhaka Division (13)
  "Dhaka",
  "Faridpur",
  "Gazipur",
  "Gopalganj",
  "Kishoreganj",
  "Madaripur",
  "Manikganj",
  "Munshiganj",
  "Narayanganj",
  "Narsingdi",
  "Rajbari",
  "Shariatpur",
  "Tangail",
  // Khulna Division (10)
  "Bagerhat",
  "Chuadanga",
  "Jashore",
  "Jhenaidah",
  "Khulna",
  "Kushtia",
  "Magura",
  "Meherpur",
  "Narail",
  "Satkhira",
  // Mymensingh Division (4)
  "Jamalpur",
  "Mymensingh",
  "Netrokona",
  "Sherpur",
  // Rajshahi Division (8)
  "Bogura",
  "Chapainawabganj",
  "Joypurhat",
  "Naogaon",
  "Natore",
  "Pabna",
  "Rajshahi",
  "Sirajganj",
  // Rangpur Division (8)
  "Dinajpur",
  "Gaibandha",
  "Kurigram",
  "Lalmonirhat",
  "Nilphamari",
  "Panchagarh",
  "Rangpur",
  "Thakurgaon",
  // Sylhet Division (4)
  "Habiganj",
  "Moulvibazar",
  "Sunamganj",
  "Sylhet",
] as const;

export const BANGLADESH_DISTRICT_COUNT = BANGLADESH_DISTRICTS.length;

export const EMAIL_MAX_LENGTH = 254;
export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const NAME_MIN_LENGTH = 2;
export const NAME_MAX_LENGTH = 100;
export const FARM_NAME_MIN_LENGTH = 2;
export const FARM_NAME_MAX_LENGTH = 120;
export const ADDRESS_MAX_LENGTH = 500;

/** Accepts 01XXXXXXXXX, 8801XXXXXXXXX or +8801XXXXXXXXX (BD mobile, 013-019). */
export const BD_PHONE_REGEX = /^(?:\+?880|0)1[3-9]\d{8}$/;

export type RegistrationField =
  | "name"
  | "email"
  | "password"
  | "phone"
  | "district"
  | "role"
  | "farmName"
  | "address";

export class RegistrationValidationError extends Error {
  readonly field: RegistrationField;

  constructor(field: RegistrationField, message: string) {
    super(message);
    this.name = "RegistrationValidationError";
    this.field = field;
  }
}

const DISTRICT_LOOKUP: ReadonlyMap<string, string> = new Map(
  BANGLADESH_DISTRICTS.map((district) => [district.toLowerCase(), district]),
);

const DISTRICT_ALIASES: ReadonlyMap<string, string> = new Map([
  ["barisal", "Barishal"],
  ["chittagong", "Chattogram"],
  ["comilla", "Cumilla"],
  ["bogra", "Bogura"],
  ["jessore", "Jashore"],
  ["coxs bazar", "Cox's Bazar"],
  ["cox's bazar", "Cox's Bazar"],
  ["chapai nawabganj", "Chapainawabganj"],
  ["maulvibazar", "Moulvibazar"],
  ["moulvi bazar", "Moulvibazar"],
]);

/** Normalizes a valid district name (case-insensitive) to its canonical spelling. */
export function normalizeDistrict(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const cleaned = value
    .trim()
    .replace(/[\u2018\u2019\u02BC]/g, "'")
    .replace(/\s+/g, " ")
    .toLowerCase();
  if (cleaned === "") return undefined;
  return DISTRICT_LOOKUP.get(cleaned) ?? DISTRICT_ALIASES.get(cleaned);
}

/**
 * Public registration may only ever choose `user` or `operator`.
 * Per the specification, any other submitted role (including `admin`) is
 * safely stored as `user`; it is never privileged.
 */
export function normalizePublicRegistrationRole(value: unknown): PublicRegistrationRole {
  if (typeof value === "string" && value.trim().toLowerCase() === "operator") {
    return "operator";
  }
  return "user";
}

export function isValidPassword(value: unknown): value is string {
  return (
    typeof value === "string" &&
    value.length >= MIN_PASSWORD_LENGTH &&
    value.length <= MAX_PASSWORD_LENGTH &&
    /[A-Z]/.test(value) &&
    /[a-z]/.test(value) &&
    /\d/.test(value) &&
    /[^A-Za-z0-9\s]/.test(value)
  );
}

export function isValidEmail(value: unknown): value is string {
  return (
    typeof value === "string" &&
    value.length <= EMAIL_MAX_LENGTH &&
    EMAIL_REGEX.test(value)
  );
}

export function isValidBdPhone(value: unknown): value is string {
  return typeof value === "string" && BD_PHONE_REGEX.test(value);
}

function validateName(value: unknown): string {
  if (typeof value !== "string") {
    throw new RegistrationValidationError("name", "Full name is required.");
  }
  const normalized = value.trim().replace(/\s+/g, " ");
  if (normalized.length === 0) {
    throw new RegistrationValidationError("name", "Full name is required.");
  }
  if (normalized.length < NAME_MIN_LENGTH || normalized.length > NAME_MAX_LENGTH) {
    throw new RegistrationValidationError(
      "name",
      `Full name must be between ${NAME_MIN_LENGTH} and ${NAME_MAX_LENGTH} characters.`,
    );
  }
  return normalized;
}

function validateEmail(value: unknown): string {
  if (typeof value !== "string") {
    throw new RegistrationValidationError("email", "A valid email address is required.");
  }
  const normalized = value.trim().toLowerCase();
  if (!isValidEmail(normalized)) {
    throw new RegistrationValidationError("email", "A valid email address is required.");
  }
  return normalized;
}

function validatePassword(value: unknown): string {
  if (!isValidPassword(value)) {
    throw new RegistrationValidationError(
      "password",
      `Password must be ${MIN_PASSWORD_LENGTH}-${MAX_PASSWORD_LENGTH} characters and include uppercase, lowercase, number, and special character.`,
    );
  }
  return value;
}

function validatePhone(value: unknown): string {
  if (typeof value !== "string") {
    throw new RegistrationValidationError("phone", "A valid Bangladesh phone number is required.");
  }
  const normalized = value.trim();
  if (!isValidBdPhone(normalized)) {
    throw new RegistrationValidationError(
      "phone",
      "Phone must be a valid Bangladesh mobile number (for example 01712345678 or +8801712345678).",
    );
  }
  return normalized;
}

function validateDistrict(value: unknown): string {
  const district = normalizeDistrict(value);
  if (district === undefined) {
    throw new RegistrationValidationError(
      "district",
      "District must be one of the 64 districts of Bangladesh.",
    );
  }
  return district;
}

function validateAddress(value: unknown): string | undefined {
  if (value === undefined || value === null) return undefined;
  if (typeof value !== "string") {
    throw new RegistrationValidationError("address", "Address must be text.");
  }
  const normalized = value.trim();
  if (normalized === "") return undefined;
  if (normalized.length > ADDRESS_MAX_LENGTH) {
    throw new RegistrationValidationError(
      "address",
      `Address must be ${ADDRESS_MAX_LENGTH} characters or fewer.`,
    );
  }
  return normalized;
}

function validateFarmName(value: unknown, required: boolean): string | undefined {
  if (value === undefined || value === null) {
    if (required) {
      throw new RegistrationValidationError(
        "farmName",
        "Farm or group name is required for Operator accounts.",
      );
    }
    return undefined;
  }
  if (typeof value !== "string") {
    throw new RegistrationValidationError("farmName", "Farm or group name must be text.");
  }
  const normalized = value.trim().replace(/\s+/g, " ");
  if (normalized === "") {
    if (required) {
      throw new RegistrationValidationError(
        "farmName",
        "Farm or group name is required for Operator accounts.",
      );
    }
    return undefined;
  }
  if (normalized.length < FARM_NAME_MIN_LENGTH || normalized.length > FARM_NAME_MAX_LENGTH) {
    throw new RegistrationValidationError(
      "farmName",
      `Farm or group name must be between ${FARM_NAME_MIN_LENGTH} and ${FARM_NAME_MAX_LENGTH} characters.`,
    );
  }
  return normalized;
}

export interface RegistrationProfileInput {
  readonly name?: unknown;
  readonly email?: unknown;
  readonly phone?: unknown;
  readonly district?: unknown;
  readonly role?: unknown;
  readonly farmName?: unknown;
  readonly address?: unknown;
}

export interface ValidatedRegistrationProfile {
  readonly name: string;
  readonly email: string;
  readonly phone: string;
  readonly district: string;
  readonly role: PublicRegistrationRole;
  readonly farmName?: string;
  readonly address?: string;
}

/**
 * Validates the registration fields stored on the user document.
 * Used both before the BetterAuth endpoint and again in databaseHooks so a
 * tampered request cannot bypass the allowlist.
 */
export function validateRegistrationProfile(input: RegistrationProfileInput): ValidatedRegistrationProfile {
  const name = validateName(input.name);
  const email = validateEmail(input.email);
  const phone = validatePhone(input.phone);
  const district = validateDistrict(input.district);
  const role = normalizePublicRegistrationRole(input.role);
  // Farm / Group Name applies only to Operator accounts; it is required for
  // operators and ignored (never persisted) for normal users.
  const farmName = role === "operator" ? validateFarmName(input.farmName, true) : undefined;
  const address = validateAddress(input.address);

  return {
    name,
    email,
    phone,
    district,
    role,
    ...(farmName === undefined ? {} : { farmName }),
    ...(address === undefined ? {} : { address }),
  };
}

export interface ValidatedRegistration extends ValidatedRegistrationProfile {
  readonly password: string;
}

export interface RegistrationInput extends RegistrationProfileInput {
  readonly password?: unknown;
}

/**
 * Validates a public email/password registration payload.
 * Returns a strictly allowlisted payload; unknown or privileged keys
 * (for example `isVerified`, `emailVerified`, `id`) are discarded.
 */
export function validateRegistrationInput(input: RegistrationInput): ValidatedRegistration {
  const profile = validateRegistrationProfile(input);
  const password = validatePassword(input.password);
  return { ...profile, password };
}

export interface ProfileUpdateInput {
  readonly name?: unknown;
  readonly phone?: unknown;
  readonly district?: unknown;
  readonly address?: unknown;
  readonly farmName?: unknown;
}

export interface ValidatedProfileUpdate {
  readonly name?: string;
  readonly phone?: string;
  readonly district?: string;
  readonly address?: string;
  readonly farmName?: string;
}

function validateAddressForUpdate(value: unknown): string {
  if (value === null || value === undefined || typeof value !== "string") {
    throw new RegistrationValidationError("address", "Address must be text.");
  }
  const normalized = value.trim();
  if (normalized.length > ADDRESS_MAX_LENGTH) {
    throw new RegistrationValidationError(
      "address",
      `Address must be ${ADDRESS_MAX_LENGTH} characters or fewer.`,
    );
  }
  // An empty string is an explicit clear of the optional address.
  return normalized;
}

function validateFarmNameForUpdate(value: unknown): string {
  if (typeof value !== "string") {
    throw new RegistrationValidationError("farmName", "Farm or group name must be text.");
  }
  const normalized = value.trim().replace(/\s+/g, " ");
  if (normalized === "") {
    throw new RegistrationValidationError("farmName", "Farm or group name cannot be blank.");
  }
  if (normalized.length < FARM_NAME_MIN_LENGTH || normalized.length > FARM_NAME_MAX_LENGTH) {
    throw new RegistrationValidationError(
      "farmName",
      `Farm or group name must be between ${FARM_NAME_MIN_LENGTH} and ${FARM_NAME_MAX_LENGTH} characters.`,
    );
  }
  return normalized;
}

/**
 * Validates the only profile fields a normal account may update through
 * BetterAuth's profile endpoint. Role and verification status are handled
 * separately and are never accepted here.
 */
export function validateProfileUpdate(input: ProfileUpdateInput): ValidatedProfileUpdate {
  const update: {
    name?: string;
    phone?: string;
    district?: string;
    address?: string;
    farmName?: string;
  } = {};
  if (input.name !== undefined) update.name = validateName(input.name);
  if (input.phone !== undefined) update.phone = validatePhone(input.phone);
  if (input.district !== undefined) update.district = validateDistrict(input.district);
  if (input.address !== undefined) update.address = validateAddressForUpdate(input.address);
  if (input.farmName !== undefined) update.farmName = validateFarmNameForUpdate(input.farmName);
  return update;
}

/**
 * Extracts only the allowlisted registration keys for a JSON response body.
 * Undefined optional fields are omitted so they are never persisted as null.
 */
export function toRegistrationRequestBody(
  validated: ValidatedRegistration,
): Record<string, string> {
  const body: Record<string, string> = {
    name: validated.name,
    email: validated.email,
    password: validated.password,
    phone: validated.phone,
    district: validated.district,
    role: validated.role,
  };
  if (validated.farmName !== undefined) body.farmName = validated.farmName;
  if (validated.address !== undefined) body.address = validated.address;
  return body;
}
