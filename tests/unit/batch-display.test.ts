import test from "node:test";
import assert from "node:assert/strict";
import { extractHomeBatches } from "../../src/features/batches/batch-display";

function homeBatch(id: number, overrides: Record<string, unknown> = {}) {
  return {
    _id: `66500000000000000000000${id}`,
    title: `Harvest ${id}`,
    district: "Rajshahi",
    farmName: "Test Farm",
    image: "https://images.example.test/harvest.jpg",
    harvestDate: "2099-06-15T00:00:00.000Z",
    availableKg: 10,
    pricePerKg: 120,
    status: "open",
    ...overrides,
  };
}

test("homepage keeps only available open batches from the B1 top-level response", () => {
  const batches = extractHomeBatches({
    batches: [
      homeBatch(1),
      homeBatch(2, { availableKg: 0 }),
      homeBatch(3, { status: "dispatched" }),
      homeBatch(4),
    ],
    total: 4,
    page: 1,
    limit: 6,
    totalPages: 1,
  });

  assert.deepEqual(
    batches?.map((batch) => batch._id),
    [
      "665000000000000000000001",
      "665000000000000000000004",
    ],
  );
});

test("homepage extraction caps cards at six and rejects malformed payloads", () => {
  const batches = extractHomeBatches({
    batches: Array.from({ length: 8 }, (_, index) => homeBatch(index + 1)),
    total: 8,
    page: 1,
    limit: 6,
    totalPages: 2,
  });
  assert.equal(batches?.length, 6);
  assert.deepEqual(extractHomeBatches({ success: true, data: { batches: [] } }), null);
});
