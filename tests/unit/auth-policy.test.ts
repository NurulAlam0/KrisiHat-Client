import test from "node:test";
import assert from "node:assert/strict";
import {
  AuthPolicyError,
  EMAIL_SIGNUP_PATH,
  applyUserCreatePolicy,
  applyUserUpdatePolicy,
  buildSanitizedSignupBody,
} from "../../src/lib/auth-policy";

const validSignup = {
  name: "Karim Mia",
  email: "karim@example.com",
  password: "StrongPass1!",
  phone: "01712345678",
  district: "Rajshahi",
  role: "user",
};

function expectPolicyError(action: () => unknown, code: AuthPolicyError["code"]): AuthPolicyError {
  let caught: unknown;
  try {
    action();
  } catch (error) {
    caught = error;
  }
  assert.ok(caught instanceof AuthPolicyError);
  assert.equal(caught.code, code);
  return caught;
}

test("sanitized signup body strips tampered privileged and unknown fields", () => {
  const sanitized = buildSanitizedSignupBody({
    ...validSignup,
    email: "  KARIM@Example.com ",
    district: "dhaka",
    farmName: "Should be dropped for user",
    address: "  House 7, Road 2 ",
    isVerified: true,
    emailVerified: true,
    id: "attacker-chosen-id",
    _id: "attacker-chosen-id",
    image: "https://evil.example/pic.png",
    passwordHash: "injected-hash",
  });

  assert.deepEqual(sanitized, {
    name: "Karim Mia",
    email: "karim@example.com",
    password: "StrongPass1!",
    phone: "01712345678",
    district: "Dhaka",
    role: "user",
    address: "House 7, Road 2",
  });
  for (const forbidden of ["isVerified", "emailVerified", "id", "_id", "image", "passwordHash", "farmName"]) {
    assert.equal(Object.prototype.hasOwnProperty.call(sanitized, forbidden), false, forbidden);
  }
});

test("sanitized signup body coerces admin and invalid roles to user", () => {
  for (const role of ["admin", "ADMIN", "superadmin", "", null, 7, { $ne: null }, ["operator"]]) {
    const sanitized = buildSanitizedSignupBody({
      ...validSignup,
      role,
      farmName: "Ignored for coerced user",
    });
    assert.equal(sanitized.role, "user", String(role));
    assert.equal("farmName" in sanitized, false);
  }
});

test("sanitized signup body allows operator only with a valid farm name", () => {
  const operator = buildSanitizedSignupBody({
    ...validSignup,
    role: "operator",
    farmName: "  Padma   Agro Farm ",
  });
  assert.equal(operator.role, "operator");
  assert.equal(operator.farmName, "Padma Agro Farm");

  const error = expectPolicyError(
    () => buildSanitizedSignupBody({ ...validSignup, role: "operator" }),
    "INVALID_REGISTRATION_INPUT",
  );
  assert.equal(error.field, "farmName");
});

test("sanitized signup body rejects weak passwords without echoing them", () => {
  const weakPassword = "weak-password-value";
  const error = expectPolicyError(
    () => buildSanitizedSignupBody({ ...validSignup, password: weakPassword }),
    "INVALID_REGISTRATION_INPUT",
  );
  assert.equal(error.field, "password");
  assert.equal(error.message.includes(weakPassword), false);
  expectPolicyError(() => buildSanitizedSignupBody({ ...validSignup, password: 123 }), "INVALID_REGISTRATION_INPUT");
});

test("email signup creation policy re-validates fields and forces unverified status", () => {
  const created = applyUserCreatePolicy(
    {
      ...validSignup,
      email: "KARIM@Example.com",
      district: "chattogram",
      role: "admin",
      isVerified: true,
      emailVerified: true,
      farmName: "Drop me",
      image: "https://provider.example/avatar.png",
      id: "server-or-adapter-id",
      emailVerifiedShouldStay: true,
    },
    EMAIL_SIGNUP_PATH,
  );

  assert.equal(created.role, "user");
  assert.equal(created.isVerified, false);
  assert.equal(created.emailVerified, false);
  assert.equal(created.email, "karim@example.com");
  assert.equal(created.district, "Chattogram");
  assert.equal("farmName" in created, false);
  // Non-policy keys owned by BetterAuth/the adapter are preserved.
  assert.equal(created.image, "https://provider.example/avatar.png");
  assert.equal(created.id, "server-or-adapter-id");
});

test("email signup creation policy preserves verified false for operators and keeps farm name", () => {
  const created = applyUserCreatePolicy(
    {
      ...validSignup,
      role: "operator",
      farmName: "  River   Farm ",
      isVerified: true,
    },
    EMAIL_SIGNUP_PATH,
  );
  assert.equal(created.role, "operator");
  assert.equal(created.farmName, "River Farm");
  assert.equal(created.isVerified, false);
  assert.equal("address" in created, false);
});

test("email signup creation policy rejects inconsistent operator data", () => {
  const error = expectPolicyError(
    () => applyUserCreatePolicy({ ...validSignup, role: "operator" }, EMAIL_SIGNUP_PATH),
    "INVALID_REGISTRATION_INPUT",
  );
  assert.equal(error.field, "farmName");
});

test("non-email (Google/OAuth) creation always forces a normal unverified user", () => {
  for (const contextPath of [undefined, null, "/callback/google", "/sign-in/social", "/link-social"]) {
    const created = applyUserCreatePolicy(
      {
        name: "Google User",
        email: "google@example.com",
        emailVerified: true,
        image: "https://lh3.googleusercontent.com/avatar",
        role: "admin",
        isVerified: true,
      },
      contextPath as string | undefined,
    );
    assert.equal(created.role, "user", String(contextPath));
    assert.equal(created.isVerified, false);
    assert.equal(created.emailVerified, true, "Google-verified email is preserved");
    assert.equal(created.name, "Google User");
    assert.equal(created.image, "https://lh3.googleusercontent.com/avatar");
    for (const field of ["phone", "district", "address", "farmName"]) {
      assert.equal(field in created, false, `${field} for ${String(contextPath)}`);
    }
  }
});

test("non-email creation rejects injected registration profile fields", () => {
  for (const [field, value] of [
    ["phone", "01712345678"],
    ["district", "Dhaka"],
    ["address", "Injected address"],
    ["farmName", "Injected farm"],
  ] as const) {
    const error = expectPolicyError(
      () =>
        applyUserCreatePolicy({
          name: "OAuth User",
          email: "oauth@example.com",
          role: "operator",
          isVerified: true,
          [field]: value,
        }),
      "INVALID_REGISTRATION_INPUT",
    );
    assert.equal(error.field, field);
  }
});

test("non-email creation policy coerces operator and invalid roles to user", () => {
  for (const role of ["operator", "operator ", "admin", "root", undefined, null]) {
    const created = applyUserCreatePolicy({ name: "OAuth", email: "oauth@example.com", role }, undefined);
    assert.equal(created.role, "user", String(role));
    assert.equal(created.isVerified, false);
  }
});

test("profile updates cannot change role or isVerified", () => {
  for (const data of [
    { role: "admin" },
    { role: "operator" },
    { role: "user" },
    { role: undefined },
    { isVerified: true },
    { isVerified: false },
    { name: "Valid Name", role: "admin" },
    { phone: "01712345678", isVerified: true },
  ]) {
    const error = expectPolicyError(() => applyUserUpdatePolicy(data), "PRIVILEGE_FIELD_UPDATE_FORBIDDEN");
    assert.match(error.message, /cannot be changed/);
  }
});

test("profile updates validate allowed profile fields and leave other keys intact", () => {
  const updated = applyUserUpdatePolicy({
    name: "  Karim   Mia ",
    phone: " 01812345678 ",
    district: "rangpur",
    address: " Holding 12 ",
    farmName: "  Green   Agro ",
    emailVerified: true,
  });
  assert.deepEqual(updated, {
    name: "Karim Mia",
    phone: "01812345678",
    district: "Rangpur",
    address: "Holding 12",
    farmName: "Green Agro",
    emailVerified: true,
  });

  const unrelated = { emailVerified: true, image: "https://example.com/a.png" };
  assert.deepEqual(applyUserUpdatePolicy(unrelated), unrelated);

  const error = expectPolicyError(
    () => applyUserUpdatePolicy({ phone: "not-a-phone" }),
    "INVALID_PROFILE_UPDATE",
  );
  assert.equal(error.field, "phone");
});
