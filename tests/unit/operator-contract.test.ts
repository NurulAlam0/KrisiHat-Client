import test from "node:test";
import assert from "node:assert/strict";
import {
  parseActiveCrops,
  parseOperatorBatchList,
  parseOperatorOrderList,
  parseOperatorStats,
} from "../../src/features/operator/operator-contract";

test("operator stats parses canonical revenue and unavailable reconciliation", () => {
  const stats = parseOperatorStats({
    success: true,
    data: {
      batchCounts: { total: 2, open: 1, dispatched: 1, delivered: 0, cancelled: 0 },
      inventory: { totalKg: 100, availableKg: 60, soldKg: 40 },
      orders: { total: 3, pending: 1, confirmed: 1, dispatched: 1, delivered: 0, cancelled: 0, failed: 0 },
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
        currency: "BDT",
      },
      recentBatches: [],
      recentOrders: [],
    },
  });
  assert.equal(stats.inventory.soldKg, 40);
  assert.equal(stats.revenue.available, false);
});

test("operator batch list parses server pagination and sold kg", () => {
  const response = parseOperatorBatchList({
    success: true,
    data: {
      items: [{
        _id: "507f1f77bcf86cd799439011",
        batchRef: "KH-B-2027-ABCDEFGH",
        cropId: "507f1f77bcf86cd799439012",
        cropName: "Mango",
        category: "Fruit",
        title: "Mango Harvest",
        description: "Test",
        image: "https://images.example.test/mango.webp",
        district: "Rajshahi",
        harvestDate: "2027-01-01T00:00:00.000Z",
        totalKg: 100,
        availableKg: 60,
        soldKg: 40,
        pricePerKg: 120,
        minOrderKg: 5,
        deliveryCharge: 80,
        status: "open",
        createdAt: "2026-12-20T00:00:00.000Z",
        updatedAt: "2026-12-20T00:00:00.000Z",
      }],
      pagination: { page: 1, limit: 9, total: 1, totalPages: 1 },
    },
  });
  assert.equal(response.items[0]?.soldKg, 40);
});

test("operator batch orders parse delivery, refund and pagination fields", () => {
  const response = parseOperatorOrderList({
    success: true,
    data: {
      summary: {
        totalOrders: 1,
        activeOrders: 1,
        excludedOrders: 0,
        soldKg: 40,
        availableKg: 60,
        unpaidPendingKg: 0,
        grossSuccessfulPaymentsBdt: 4880,
        refundedBdt: 0,
        netCollectedBdt: 4880,
        refundPendingBdt: 0,
        duplicateCaptureRefundPendingBdt: 0,
        totalRefundPendingBdt: 0,
        duplicateCaptureExposureBdt: 0,
      },
      items: [{
        _id: "507f1f77bcf86cd799439013",
        orderRef: "KH-ORD-2027-ABCDEFGH",
        buyerName: "Buyer",
        buyerEmail: "buyer@example.test",
        buyerPhone: "01712345678",
        deliveryAddress: "Test address",
        deliveryDistrict: "Rajshahi",
        quantityKg: 40,
        totalAmount: 4880,
        status: "confirmed",
        paymentStatus: "paid",
        payment: { status: "succeeded", paymentMethodType: "card" },
        createdAt: "2026-12-20T00:00:00.000Z",
      }],
      pagination: { page: 1, limit: 9, total: 1, totalPages: 1 },
    },
  });
  assert.equal(response.items[0]?.payment?.status, "succeeded");
  assert.equal(response.summary.soldKg, 40);
});

test("active crop parser excludes inactive crops", () => {
  const crops = parseActiveCrops({
    success: true,
    data: {
      items: [
        { _id: "507f1f77bcf86cd799439014", name: "Mango", category: "Fruit", isActive: true },
        { _id: "507f1f77bcf86cd799439015", name: "Old Crop", category: "Fruit", isActive: false },
      ],
    },
  });
  assert.deepEqual(crops.map((crop) => crop.name), ["Mango"]);
});
