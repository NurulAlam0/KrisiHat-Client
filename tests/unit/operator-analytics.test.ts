import test from "node:test";
import assert from "node:assert/strict";
import {
  OPERATOR_ANALYTICS_MAX_BATCHES,
  OPERATOR_ANALYTICS_MAX_ORDERS,
  buildDailyTasks,
  buildOperatorAnalytics,
  isCountableOrder,
  lastMonths,
  monthKey,
  type AnalyticsBatch,
  type AnalyticsOrder,
} from "../../src/features/operator/operator-analytics";

const NOW = new Date("2026-12-21T12:00:00.000Z");

function batch(overrides: Partial<AnalyticsBatch> = {}): AnalyticsBatch {
  return {
    _id: "batch-1",
    status: "open",
    harvestDate: "2026-12-10",
    availableKg: 10,
    pricePerKg: 40,
    ...overrides,
  };
}

function order(overrides: Partial<AnalyticsOrder> = {}): AnalyticsOrder {
  return {
    buyerEmail: "buyer-a@example.com",
    totalAmount: 500,
    status: "confirmed",
    paymentStatus: "paid",
    createdAt: "2026-12-05T00:00:00.000Z",
    ...overrides,
  };
}

test("month helpers produce local month keys, oldest first", () => {
  assert.equal(monthKey(new Date(2026, 11, 21)), "2026-12");
  assert.deepEqual(lastMonths(new Date(2026, 11, 21), 3), ["2026-10", "2026-11", "2026-12"]);
});

test("countable orders exclude cancelled and failed", () => {
  assert.equal(isCountableOrder(order({ status: "confirmed" })), true);
  assert.equal(isCountableOrder(order({ status: "cancelled" })), false);
  assert.equal(isCountableOrder(order({ status: "failed" })), false);
});

test("analytics values inventory, average, earnings and retention from scanned rows", () => {
  const analytics = buildOperatorAnalytics({
    batches: [
      batch({ availableKg: 10, pricePerKg: 40 }),
      batch({ _id: "batch-2", status: "cancelled", availableKg: 99, pricePerKg: 99 }),
      batch({ _id: "batch-3", status: "delivered", availableKg: 5, pricePerKg: 100 }),
    ],
    orders: [
      order(),
      order({ buyerEmail: "buyer-a@example.com", totalAmount: 1500, createdAt: "2026-11-20T00:00:00.000Z" }),
      order({ buyerEmail: "buyer-b@example.com", totalAmount: 700, status: "cancelled" }),
      order({ buyerEmail: "buyer-b@example.com", totalAmount: 900, paymentStatus: "unpaid" }),
      order({ buyerEmail: "buyer-c@example.com", totalAmount: 300, status: "failed" }),
    ],
    batchesComplete: true,
    ordersComplete: true,
    now: NOW,
  });

  // Cancelled batches are not sellable stock; delivered batches still count.
  assert.equal(analytics.inventoryValueBdt, 10 * 40 + 5 * 100);
  // Averages use non-cancelled, non-failed orders only: (500 + 1500 + 900) / 3.
  assert.equal(analytics.averageOrderBdt, (500 + 1500 + 900) / 3);
  // Only paid orders created this month count as earnings: the ৳500 December
  // payment (the ৳900 order is still unpaid).
  assert.equal(analytics.monthlyEarningsBdt, 500);
  // Buyers A (2 countable orders) and B (1) → one of two buyers repeats.
  assert.equal(analytics.retentionPercent, 50);
  assert.equal(analytics.ordersComplete, true);
  assert.equal(analytics.batchesComplete, true);

  const december = analytics.monthlyOrders.find((row) => row.month === monthKey(NOW));
  assert.equal(december?.count, 2, "December holds the two countable December orders");
});

test("capped scans refuse derived totals instead of understating them", () => {
  const analytics = buildOperatorAnalytics({
    batches: Array.from({ length: OPERATOR_ANALYTICS_MAX_BATCHES }, (_, index) => batch({ _id: `b-${index}` })),
    orders: Array.from({ length: OPERATOR_ANALYTICS_MAX_ORDERS }, () => order()),
    batchesComplete: true,
    ordersComplete: true,
    now: NOW,
  });

  assert.equal(analytics.batchesComplete, false);
  assert.equal(analytics.ordersComplete, false);
  assert.equal(analytics.inventoryValueBdt, null);
  assert.equal(analytics.averageOrderBdt, null);
  assert.equal(analytics.monthlyEarningsBdt, null);
  assert.equal(analytics.retentionPercent, null);
});

test("retention stays null until at least two distinct buyers exist", () => {
  const analytics = buildOperatorAnalytics({
    batches: [],
    orders: [order(), order({ createdAt: "2026-12-06T00:00:00.000Z" })],
    batchesComplete: true,
    ordersComplete: true,
    now: NOW,
  });

  assert.equal(analytics.retentionPercent, null);
});

test("daily tasks prioritize confirmations, then dispatch, harvest and sold-out", () => {
  const tasks = buildDailyTasks({
    batchCounts: { total: 3, open: 2, dispatched: 1 },
    orders: { pending: 2 },
    batches: [
      batch({ _id: "soon", harvestDate: "2026-12-25" }),
      batch({ _id: "far", harvestDate: "2027-06-01" }),
      batch({ _id: "out", availableKg: 0 }),
      batch({ _id: "gone", status: "cancelled", harvestDate: "2026-12-22" }),
    ],
    now: NOW,
  });

  assert.deepEqual(
    tasks.map((task) => task.key),
    ["pending-orders", "dispatched-batches", "harvest-soon", "sold-out"],
  );
  assert.equal(tasks[0]?.detail, "2 pre-orders awaiting confirmation");
  assert.equal(tasks[2]?.detail, "1 batch harvest within 7 days");
});

test("daily tasks stay empty when nothing needs attention", () => {
  const tasks = buildDailyTasks({
    batchCounts: { total: 1, open: 1, dispatched: 0 },
    orders: { pending: 0 },
    batches: [batch({ harvestDate: "2027-01-01" })],
    now: NOW,
  });

  assert.deepEqual(tasks, []);
});
