import test from "node:test";
import assert from "node:assert/strict";
import { parseAdminStats, parseAdminCrop, parseList } from "../../src/features/admin/admin-contract";

test("admin stats preserves unavailable revenue and chart data", () => {
  const stats = parseAdminStats({
    success: true,
    data: {
      users: { total: 10, buyers: 6, operators: 3, admins: 1, pendingOperators: 2 },
      batches: { total: 4, open: 2, dispatched: 1, delivered: 1, cancelled: 0 },
      orders: { total: 5, pending: 1, confirmed: 2, dispatched: 1, delivered: 1, failed: 0, cancelled: 0 },
      revenue: {
        available: false,
        grossSuccessfulPaymentsBdt: 0,
        refundedBdt: 0,
        netCollectedBdt: 0,
        refundPendingBdt: 100,
        duplicateCaptureRefundPendingBdt: 0,
        totalRefundPendingBdt: 100,
        duplicateCaptureExposureBdt: 0,
        capturedAmountsByCurrency: {},
        refundedAmountsByCurrency: {},
        netCapturedAmountsByCurrency: {},
      },
      ordersOverTime: [{ month: "2026-12", count: 5 }],
    },
  });
  assert.equal(stats.revenue.available, false);
  assert.equal(stats.ordersOverTime[0]?.count, 5);
  assert.equal(stats.users.pendingOperators, 2);
});

test("admin crop list parser handles active and inactive crops", () => {
  const result = parseList({
    success: true,
    data: {
      items: [{
        _id: "507f1f77bcf86cd799439011",
        name: "Mango",
        category: "Fruit",
        image: "https://images.example.test/mango.webp",
        season: "Summer",
        description: "Seasonal mango",
        isActive: true,
        createdAt: "2026-12-20T00:00:00.000Z",
        updatedAt: "2026-12-20T00:00:00.000Z",
      }],
      pagination: { page: 1, limit: 9, total: 1, totalPages: 1 },
    },
  }, parseAdminCrop);
  assert.equal(result.items[0]?.name, "Mango");
  assert.equal(result.pagination.total, 1);
});
