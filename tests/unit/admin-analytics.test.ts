import test from "node:test";
import assert from "node:assert/strict";
import {
  ANALYTICS_MAX_PAYMENTS,
  buildAdminAnalytics,
  type RevenueBatch,
  type RevenuePayment,
} from "../../src/features/admin/admin-analytics";

const MONTHS = ["2026-11", "2026-12"];

const BATCHES: RevenueBatch[] = [
  { _id: "batch-cauliflower", cropName: "Cauliflower", category: "Vegetable", farmName: "Greenfield Dev Farm A" },
  { _id: "batch-spinach", cropName: "Spinach", category: "Vegetable", farmName: "Barind Mango Growers" },
];

function payment(overrides: Partial<RevenuePayment> = {}): RevenuePayment {
  return {
    batchId: "batch-cauliflower",
    cropName: "Cauliflower",
    orderAmountBdt: 100,
    status: "succeeded",
    captureDisposition: null,
    createdAt: "2026-12-05T00:00:00.000Z",
    ...overrides,
  };
}

test("revenue breakdowns count only succeeded, non-duplicate payments inside the window", () => {
  const analytics = buildAdminAnalytics({
    payments: [
      payment({ orderAmountBdt: 100 }),
      payment({ orderAmountBdt: 200, createdAt: "2026-11-14T00:00:00.000Z" }),
      payment({ orderAmountBdt: 500, status: "failed" }),
      payment({ orderAmountBdt: 900, status: "pending" }),
      payment({ orderAmountBdt: 700, captureDisposition: "duplicate_capture" }),
      payment({ orderAmountBdt: 400, createdAt: "2026-10-02T00:00:00.000Z" }),
    ],
    batches: BATCHES,
    months: MONTHS,
  });

  assert.equal(analytics.countedPayments, 2);
  assert.equal(analytics.complete, true);
  assert.deepEqual(analytics.monthlyRevenue, [
    { month: "2026-11", amountBdt: 200 },
    { month: "2026-12", amountBdt: 100 },
  ]);
  assert.deepEqual(analytics.revenueByCategory, [{ label: "Vegetable", amountBdt: 300 }]);
  assert.deepEqual(analytics.topFarmerGroups, [{ label: "Greenfield Dev Farm A", amountBdt: 300 }]);

  const charted = analytics.monthlyRevenue.reduce((sum, row) => sum + row.amountBdt, 0);
  assert.equal(charted, analytics.revenueByCategory[0]?.amountBdt);
});

test("payments without a matching batch fall back to the crop category and an unassigned farm", () => {
  const analytics = buildAdminAnalytics({
    payments: [
      payment({ batchId: "unknown-batch", cropName: "Spinach", orderAmountBdt: 250 }),
      payment({ batchId: "unknown-batch", cropName: "Mango", orderAmountBdt: 50 }),
    ],
    batches: BATCHES,
    months: MONTHS,
  });

  assert.deepEqual(analytics.revenueByCategory, [
    { label: "Vegetable", amountBdt: 250 },
    { label: "Other", amountBdt: 50 },
  ]);
  assert.deepEqual(analytics.topFarmerGroups, [
    { label: "Unassigned farm", amountBdt: 300 },
  ]);
});

test("breakdowns are marked incomplete when the payment scan reaches the cap", () => {
  const analytics = buildAdminAnalytics({
    payments: Array.from({ length: ANALYTICS_MAX_PAYMENTS }, () => payment()),
    batches: BATCHES,
    months: MONTHS,
  });

  assert.equal(analytics.complete, false);
  assert.equal(analytics.scannedPayments, ANALYTICS_MAX_PAYMENTS);
});
