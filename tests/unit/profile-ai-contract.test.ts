import test from "node:test";
import assert from "node:assert/strict";
import { buildProfileUpdateBody, profileUpdateChanged } from "../../src/features/profile/profile-contract";
import { buildAiHistory, parseAiChatResponse } from "../../src/features/ai/ai-contract";

test("profile update allowlists supported fields and requires operator farm name", () => {
  assert.deepEqual(
    buildProfileUpdateBody({
      name: " Farhana Yasmin ",
      phone: " 01712345678 ",
      district: "Dhaka",
      address: " Test address ",
      farmName: "",
      role: "user",
    }),
    {
      name: "Farhana Yasmin",
      phone: "01712345678",
      district: "Dhaka",
      address: "Test address",
    },
  );
  assert.throws(
    () =>
      buildProfileUpdateBody({
        name: "Operator",
        phone: "",
        district: "",
        address: "",
        farmName: "",
        role: "operator",
      }),
  );
});

test("profile dirty-state comparison detects supported field changes only", () => {
  const original = { name: "Buyer", phone: "01712345678", district: "Dhaka", address: "Address" };
  assert.equal(profileUpdateChanged(original, { ...original, name: "Buyer Name" }), true);
  assert.equal(profileUpdateChanged(original, original), false);
});

test("AI history is bounded and alternates roles", () => {
  const history = buildAiHistory([
    { role: "user", content: "Mango availability" },
    { role: "assistant", content: "I can describe verified batches." },
    { role: "assistant", content: "duplicate same-role turn" },
    { role: "user", content: "When is harvest?" },
  ]);
  assert.deepEqual(history, [
    { role: "user", content: "Mango availability" },
    { role: "assistant", content: "I can describe verified batches." },
    { role: "user", content: "When is harvest?" },
  ]);
});

test("AI response parser accepts only server references with internal batch paths", () => {
  const response = parseAiChatResponse({
    success: true,
    data: {
      reply: "A verified batch is available.",
      references: [
        {
          type: "batch",
          id: "507f1f77bcf86cd799439011",
          batchRef: "KH-B-2027-ABCDEFGH",
          title: "Mango Harvest",
          href: "/batches/507f1f77bcf86cd799439011",
        },
        {
          type: "batch",
          id: "507f1f77bcf86cd799439012",
          batchRef: "fabricated",
          title: "Wrong link",
          href: "https://evil.example/batch",
        },
      ],
    },
  });
  assert.equal(response.references.length, 1);
  assert.equal(response.references[0]?.href, "/batches/507f1f77bcf86cd799439011");
});
