import test from "node:test";
import assert from "node:assert/strict";
import {
  applyBatchSearchPatch,
  buildBatchListQuery,
  getBatchOrderBlockReason,
  isPastHarvestDate,
  isValidBatchIdentifier,
  parseBatchDetailResponse,
  parseBatchListResponse,
  parseBatchSearchState,
  serializeBatchSearchState,
  validateOrderQuantity,
} from "../../src/features/batches/catalog";
import type { BatchSummary } from "../../src/features/batches/types";

const BATCH: BatchSummary = {
  _id: "665000000000000000000001",
  batchRef: "KH-B-2026-AAAAAAAAAA",
  cropId: "665000000000000000000002",
  cropName: "Mango",
  category: "Fruit",
  title: "Test orchard harvest",
  description: "Harvest description.",
  image: "https://images.example.test/harvest.jpg",
  district: "Rajshahi",
  harvestDate: "2099-06-15T00:00:00.000Z",
  totalKg: 500,
  availableKg: 450,
  pricePerKg: 120,
  minOrderKg: 5,
  deliveryCharge: 80,
  status: "open",
  isSoldOut: false,
  operatorName: "Test Operator",
  farmName: "Test Farm",
  operatorVerified: true,
  createdAt: "2099-01-01T00:00:00.000Z",
  updatedAt: "2099-01-01T00:00:00.000Z",
};

test("catalog query state uses B1 defaults and emits supported filters", () => {
  const defaults = parseBatchSearchState(new URLSearchParams());
  assert.deepEqual(defaults, {
    search: "",
    category: null,
    district: null,
    sort: "harvest-asc",
    page: 1,
  });
  assert.equal(
    buildBatchListQuery(defaults),
    "sort=harvest-asc&page=1&limit=9",
  );
  assert.equal(serializeBatchSearchState(defaults), "");

  const filters = parseBatchSearchState(
    new URLSearchParams(
      "search=tomato&category=Vegetable&district=Rajshahi&sort=price-desc&page=3",
    ),
  );
  assert.deepEqual(filters, {
    search: "tomato",
    category: "Vegetable",
    district: "Rajshahi",
    sort: "price-desc",
    page: 3,
  });
  assert.equal(
    serializeBatchSearchState(filters),
    "search=tomato&category=Vegetable&district=Rajshahi&sort=price-desc&page=3",
  );
});

test("invalid URL filters fall back to safe catalog defaults", () => {
  assert.deepEqual(
    parseBatchSearchState(
      new URLSearchParams(
        "category=Unknown&district=NotADistrict&sort=recommended&page=0",
      ),
    ),
    {
      search: "",
      category: null,
      district: null,
      sort: "harvest-asc",
      page: 1,
    },
  );
});

test("filter, search, and sort changes reset pagination", () => {
  const current = {
    search: "",
    category: null,
    district: null,
    sort: "harvest-asc" as const,
    page: 4,
  };
  assert.equal(applyBatchSearchPatch(current, { category: "Fruit" }).page, 1);
  assert.equal(applyBatchSearchPatch(current, { search: "mango" }).page, 1);
  assert.equal(applyBatchSearchPatch(current, { sort: "price-asc" }).page, 1);
  assert.equal(applyBatchSearchPatch(current, { page: 2 }).page, 2);
});

test("B1 list response is parsed from its top-level envelope without private fields", () => {
  const parsed = parseBatchListResponse(
    {
      batches: [{ ...BATCH, operatorEmail: "private@example.test" }],
      total: 1,
      page: 1,
      limit: 9,
      totalPages: 1,
    },
    1,
  );
  assert.ok(parsed);
  assert.equal(parsed.batches[0]?.title, BATCH.title);
  assert.equal("operatorEmail" in parsed.batches[0]!, false);

  assert.equal(
    parseBatchListResponse(
      { success: true, data: { batches: [], total: 0, page: 1, limit: 9, totalPages: 0 } },
      1,
    ),
    null,
  );
  assert.equal(
    parseBatchListResponse(
      {
        batches: [{ ...BATCH, status: "dispatched" }],
        total: 1,
        page: 1,
        limit: 9,
        totalPages: 1,
      },
      1,
    ),
    null,
  );
  assert.equal(
    parseBatchListResponse(
      {
        batches: [{ ...BATCH, isSoldOut: true }],
        total: 1,
        page: 1,
        limit: 9,
        totalPages: 1,
      },
      1,
    ),
    null,
  );
});

test("B1 detail response and supported ObjectId/reference identifiers are handled", () => {
  assert.deepEqual(
    parseBatchDetailResponse({ success: true, data: BATCH }),
    BATCH,
  );
  assert.equal(parseBatchDetailResponse({ success: false, data: BATCH }), null);
  assert.equal(isValidBatchIdentifier(BATCH._id), true);
  assert.equal(isValidBatchIdentifier(BATCH.batchRef), true);
  assert.equal(isValidBatchIdentifier("KH-B-2026-AAAAAA"), false);
  assert.equal(isValidBatchIdentifier("not-a-batch-id"), false);
  assert.equal(isValidBatchIdentifier("KH-B-2026-AAAAAAAAAA/other"), false);
});

test("order eligibility uses Bangladesh harvest dates and available stock", () => {
  const beforeHarvest = new Date("2099-06-14T18:00:00.000Z");
  assert.equal(isPastHarvestDate(BATCH.harvestDate, beforeHarvest), false);
  assert.equal(
    isPastHarvestDate(BATCH.harvestDate, new Date("2099-06-15T18:00:00.000Z")),
    true,
  );
  assert.equal(getBatchOrderBlockReason(BATCH, beforeHarvest), null);
  assert.equal(
    getBatchOrderBlockReason(
      { ...BATCH, availableKg: 0, isSoldOut: true },
      beforeHarvest,
    ),
    "sold-out",
  );
  assert.equal(
    getBatchOrderBlockReason(
      { ...BATCH, availableKg: 3 },
      beforeHarvest,
    ),
    "below-minimum",
  );
  assert.equal(
    getBatchOrderBlockReason(
      { ...BATCH, status: "cancelled" },
      beforeHarvest,
    ),
    "not-open",
  );
});

test("quantity validation enforces whole kilograms, minimum, and available stock", () => {
  const beforeHarvest = new Date("2099-06-14T18:00:00.000Z");
  assert.equal(validateOrderQuantity("5", BATCH, beforeHarvest), null);
  assert.equal(
    validateOrderQuantity("4", BATCH, beforeHarvest),
    "The minimum order is 5 kg.",
  );
  assert.equal(
    validateOrderQuantity("5.5", BATCH, beforeHarvest),
    "Enter a quantity in whole kilograms.",
  );
  assert.equal(
    validateOrderQuantity("451", BATCH, beforeHarvest),
    "Only 450 kg are currently available.",
  );
});
