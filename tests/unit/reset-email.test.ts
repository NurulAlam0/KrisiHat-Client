import test from "node:test";
import assert from "node:assert/strict";
import {
  buildResetEmail,
  resolveResetDelivery,
} from "../../src/lib/reset-email";

const URL_UNDER_TEST = "http://localhost:3000/api/auth/reset-password/abc123?callbackURL=http%3A%2F%2Flocalhost%3A3000%2Freset-password";

test("delivery channel prefers Resend, falls back to the dev inbox, and never pretends in production", () => {
  assert.equal(resolveResetDelivery({ RESEND_API_KEY: "re_123" }, "development"), "resend");
  assert.equal(resolveResetDelivery({ RESEND_API_KEY: "re_123" }, "production"), "resend");
  assert.equal(resolveResetDelivery({ RESEND_API_KEY: "   " }, "development"), "dev-inbox");
  assert.equal(resolveResetDelivery({}, "development"), "dev-inbox");
  assert.equal(resolveResetDelivery({}, "test"), "dev-inbox");
  assert.equal(resolveResetDelivery({}, "production"), "unavailable");
});

test("reset email carries the link, the recipient and a single-use warning", () => {
  const email = buildResetEmail({ to: "buyer-a@krishihat-dev.example", url: URL_UNDER_TEST });
  assert.equal(email.from, "KrishiHaat <onboarding@resend.dev>");
  assert.deepEqual(email.to, ["buyer-a@krishihat-dev.example"]);
  assert.equal(email.subject, "Reset your KrishiHaat password");
  assert.ok(email.text.includes(URL_UNDER_TEST));
  assert.ok(email.html.includes(URL_UNDER_TEST));
  assert.match(email.text, /30 minutes/);
  assert.match(email.text, /ignore this email/);
});

test("reset email honours a configured sender and escapes the link in HTML", () => {
  const email = buildResetEmail(
    { to: "op-a@krishihat-dev.example", url: "https://example.test/reset?a=1&b=2" },
    { EMAIL_FROM: "KrishiHaat <alerts@example.test>" },
  );
  assert.equal(email.from, "KrishiHaat <alerts@example.test>");
  assert.ok(email.html.includes("a=1&amp;b=2"));
  assert.ok(email.text.includes("a=1&b=2"));
});
