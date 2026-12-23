import test from "node:test";
import assert from "node:assert/strict";
import {
  BANGLADESH_DISTRICTS,
  BANGLADESH_DISTRICT_COUNT,
  BD_PHONE_REGEX,
  MIN_PASSWORD_LENGTH,
  RegistrationValidationError,
  isValidBdPhone,
  isValidEmail,
  isValidPassword,
  normalizeDistrict,
  normalizePublicRegistrationRole,
  toRegistrationRequestBody,
  validateProfileUpdate,
  validateRegistrationInput,
} from "../../src/lib/auth-validation";

const baseRegistration = {
  name: "Rahim Uddin",
  email: "Rahim@Example.com",
  password: "Secret1!",
  phone: "01712345678",
  district: "Dhaka",
  role: "user",
};

function expectFieldError(action: () => unknown, field: string): RegistrationValidationError {
  let caught: unknown;
  try {
    action();
  } catch (error) {
    caught = error;
  }
  assert.ok(caught instanceof RegistrationValidationError, `expected validation error for ${field}`);
  assert.equal(caught.field, field);
  return caught;
}

test("Bangladesh district list contains exactly the 64 canonical districts", () => {
  assert.equal(BANGLADESH_DISTRICT_COUNT, 64);
  assert.equal(new Set(BANGLADESH_DISTRICTS).size, 64);
  for (const district of ["Dhaka", "Chattogram", "Khulna", "Rajshahi", "Sylhet", "Rangpur", "Barishal", "Mymensingh"]) {
    assert.ok(BANGLADESH_DISTRICTS.includes(district as never), district);
  }
});

test("district normalization is case-insensitive and handles known aliases", () => {
  assert.equal(normalizeDistrict("  dhaka  "), "Dhaka");
  assert.equal(normalizeDistrict("COX'S BAZAR"), "Cox's Bazar");
  assert.equal(normalizeDistrict("Cox\u2019s Bazar"), "Cox's Bazar");
  assert.equal(normalizeDistrict("Chittagong"), "Chattogram");
  assert.equal(normalizeDistrict("Barisal"), "Barishal");
  assert.equal(normalizeDistrict("Comilla"), "Cumilla");
  assert.equal(normalizeDistrict("Jessore"), "Jashore");
  assert.equal(normalizeDistrict("Bogra"), "Bogura");
  assert.equal(normalizeDistrict("Atlantis"), undefined);
  assert.equal(normalizeDistrict(42), undefined);
  assert.equal(normalizeDistrict(""), undefined);
});

test("public registration roles allow only user/operator and coerce everything else to user", () => {
  assert.equal(normalizePublicRegistrationRole("user"), "user");
  assert.equal(normalizePublicRegistrationRole("operator"), "operator");
  assert.equal(normalizePublicRegistrationRole(" OPERATOR "), "operator");
  assert.equal(normalizePublicRegistrationRole("admin"), "user");
  assert.equal(normalizePublicRegistrationRole("ADMIN"), "user");
  assert.equal(normalizePublicRegistrationRole("superadmin"), "user");
  assert.equal(normalizePublicRegistrationRole(""), "user");
  assert.equal(normalizePublicRegistrationRole(undefined), "user");
  assert.equal(normalizePublicRegistrationRole(null), "user");
  assert.equal(normalizePublicRegistrationRole({ role: "admin" }), "user");
});

test("password policy requires 8+ characters with upper, lower, number and special character", () => {
  assert.equal(MIN_PASSWORD_LENGTH, 8);
  for (const valid of ["Secret1!", "Abcdef1!", "Aa1234!b", "A1b2C3d4!"]) {
    assert.equal(isValidPassword(valid), true, valid);
  }
  for (const invalid of ["Abc12!", "abcdefgh", "ABCDEFG1", "12345678", "abcdef1!", "", null, undefined, 123456, "A".repeat(128) + "a!"]) {
    assert.equal(isValidPassword(invalid), false, String(invalid));
  }
  assert.equal(isValidPassword("A".repeat(125) + "a1!"), true);
});

test("email and Bangladesh mobile validation accept only valid formats", () => {
  assert.equal(isValidEmail("farmer@example.com"), true);
  assert.equal(isValidEmail("not-an-email"), false);
  assert.equal(isValidEmail("a@b"), false);
  assert.equal(isValidEmail(`${"a".repeat(250)}@b.co`), false);

  for (const valid of ["01712345678", "01812345678", "01912345678", "8801712345678", "+8801712345678", "01312345678"]) {
    assert.equal(isValidBdPhone(valid), true, valid);
    assert.equal(BD_PHONE_REGEX.test(valid), true);
  }
  for (const invalid of ["01112345678", "01212345678", "0171234567", "017123456789", "+88001712345678", "01712abc678", "12345", ""]) {
    assert.equal(isValidBdPhone(invalid), false, invalid);
  }
});

test("normal user registration validates and normalizes all required fields", () => {
  // Variable (not a fresh literal) so the test can pass extra tampered keys.
  const tamperedInput = {
    ...baseRegistration,
    name: "  Rahim   Uddin ",
    phone: " 01812345678 ",
    district: "khulna",
    address: "  Village Road  ",
    // Farm/group name does not apply to normal users and must not be persisted.
    farmName: "Not applicable farm",
    isVerified: true,
    emailVerified: true,
    role: "admin",
  };
  const validated = validateRegistrationInput(tamperedInput);
  assert.deepEqual(validated, {
    name: "Rahim Uddin",
    email: "rahim@example.com",
    password: "Secret1!",
    phone: "01812345678",
    district: "Khulna",
    role: "user",
    address: "Village Road",
  });
});

test("operator registration requires a valid farm or group name", () => {
  const operator = validateRegistrationInput({
    ...baseRegistration,
    role: "operator",
    farmName: "  Green   Valley Farm ",
  });
  assert.equal(operator.role, "operator");
  assert.equal(operator.farmName, "Green Valley Farm");
  assert.equal("address" in operator, false);

  const missing = expectFieldError(
    () => validateRegistrationInput({ ...baseRegistration, role: "operator" }),
    "farmName",
  );
  assert.match(missing.message, /required for Operator/);

  expectFieldError(
    () => validateRegistrationInput({ ...baseRegistration, role: "operator", farmName: "   " }),
    "farmName",
  );
  expectFieldError(
    () => validateRegistrationInput({ ...baseRegistration, role: "operator", farmName: "A" }),
    "farmName",
  );
  expectFieldError(
    () => validateRegistrationInput({ ...baseRegistration, role: "operator", farmName: 123 }),
    "farmName",
  );
});

test("registration rejects missing or invalid required fields with field-specific errors", () => {
  expectFieldError(() => validateRegistrationInput({ ...baseRegistration, name: "" }), "name");
  expectFieldError(() => validateRegistrationInput({ ...baseRegistration, name: "A" }), "name");
  expectFieldError(() => validateRegistrationInput({ ...baseRegistration, name: undefined }), "name");
  expectFieldError(() => validateRegistrationInput({ ...baseRegistration, email: "invalid" }), "email");
  expectFieldError(() => validateRegistrationInput({ ...baseRegistration, email: "" }), "email");
  expectFieldError(() => validateRegistrationInput({ ...baseRegistration, password: "short" }), "password");
  expectFieldError(() => validateRegistrationInput({ ...baseRegistration, password: "alllowercase1" }), "password");
  expectFieldError(() => validateRegistrationInput({ ...baseRegistration, password: "ALLUPPERCASE1" }), "password");
  expectFieldError(() => validateRegistrationInput({ ...baseRegistration, phone: "12345" }), "phone");
  expectFieldError(() => validateRegistrationInput({ ...baseRegistration, phone: undefined }), "phone");
  expectFieldError(() => validateRegistrationInput({ ...baseRegistration, district: "Atlantis" }), "district");
  expectFieldError(() => validateRegistrationInput({ ...baseRegistration, district: "" }), "district");
  expectFieldError(
    () => validateRegistrationInput({ ...baseRegistration, address: "x".repeat(501) }),
    "address",
  );
  expectFieldError(
    () => validateRegistrationInput({ ...baseRegistration, address: { line1: "Road" } }),
    "address",
  );
});

test("registration request body allowlist strips unknown, privileged and password-echo fields", () => {
  const validated = validateRegistrationInput({ ...baseRegistration, role: "operator", farmName: "Tea Garden" });
  const body = toRegistrationRequestBody(validated);
  assert.deepEqual(body, {
    name: "Rahim Uddin",
    email: "rahim@example.com",
    password: "Secret1!",
    phone: "01712345678",
    district: "Dhaka",
    role: "operator",
    farmName: "Tea Garden",
  });
  assert.deepEqual(Object.keys(body).sort(), [
    "district",
    "email",
    "farmName",
    "name",
    "password",
    "phone",
    "role",
  ]);
});

test("profile update validation only accepts the allowed profile fields", () => {
  assert.deepEqual(
    validateProfileUpdate({
      name: "  New   Name ",
      phone: "01912345678",
      district: "sylhet",
      address: "  House 1 ",
      farmName: "  Fresh   Farm ",
    }),
    {
      name: "New Name",
      phone: "01912345678",
      district: "Sylhet",
      address: "House 1",
      farmName: "Fresh Farm",
    },
  );
  assert.deepEqual(validateProfileUpdate({ address: "" }), { address: "" });
  assert.deepEqual(validateProfileUpdate({}), {});
  expectFieldError(() => validateProfileUpdate({ phone: "bad" }), "phone");
  expectFieldError(() => validateProfileUpdate({ district: "Nowhere" }), "district");
  expectFieldError(() => validateProfileUpdate({ farmName: "  " }), "farmName");
  expectFieldError(() => validateProfileUpdate({ address: null }), "address");
  expectFieldError(() => validateProfileUpdate({ name: "A" }), "name");
});
