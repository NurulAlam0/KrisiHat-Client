import test from "node:test";
import assert from "node:assert/strict";
import {
  buyerOrderRequestOptions,
  buildBuyerOrderQuery,
  createBuyerOrderAttempt,
  getBuyerOrderRequestFailure,
  getBuyerOrderSummary,
  isValidB4BuyerPhone,
  parseBuyerOrderCreateResponse,
  parseBuyerOrderDetailsResponse,
  parseBuyerOrderListResponse,
  type BuyerOrder,
  type BuyerOrderListResponse,
} from "../../src/features/orders/order-contract";
import { ApiRequestError } from "../../src/lib/api-client";

function makeOrder(overrides: Partial<BuyerOrder> = {}): BuyerOrder {
  return {
    _id: "64b000000000000000000001",
    orderRef: "KH-ORD-2026-TEST",
    batchId: "64b000000000000000000002",
    batchRef: "KH-B-2026-TEST",
    batchTitle: "Harvest batch",
    cropName: "Mango",
    image: "https://images.example.test/mango.webp",
    harvestDate: "2027-06-15T00:00:00.000Z",
    farmName: "Farm group",
    quantityKg: 5,
    pricePerKg: 120,
    deliveryCharge: 80,
    totalAmount: 680,
    status: "pending",
    paymentStatus: "unpaid",
    createdAt: "2026-12-14T10:00:00.000Z",
    updatedAt: "2026-12-14T10:00:00.000Z",
    ...overrides,
  };
}

function makeList(
  orders: readonly BuyerOrder[],
  pagination: BuyerOrderListResponse["pagination"],
): unknown {
  return {
    success: true,
    data: {
      items: orders,
      pagination,
    },
  };
}

test("parses B4 list, create, and details response envelopes", () => {
  const order = makeOrder();
  const list = parseBuyerOrderListResponse(
    makeList([order], { page: 1, limit: 9, total: 1, totalPages: 1 }),
  );
  assert.equal(list.items[0]?.orderRef, order.orderRef);
  assert.equal(parseBuyerOrderCreateResponse({ success: true, data: { order } })._id, order._id);
  assert.deepEqual(
    parseBuyerOrderDetailsResponse({
      success: true,
      data: { order: { ...order, deliveryAddress: "Road 1", deliveryDistrict: "Dhaka" }, payments: [] },
    }),
    {
      order: { ...order, deliveryAddress: "Road 1", deliveryDistrict: "Dhaka" },
      paymentCount: 0,
    },
  );
});

test("rejects malformed or unsupported order response fields", () => {
  assert.throws(
    () =>
      parseBuyerOrderListResponse({
        success: true,
        data: { items: [], pagination: { page: 0, limit: 9, total: 0, totalPages: 0 } },
      }),
    /pagination is invalid/,
  );
  assert.throws(
    () => parseBuyerOrderCreateResponse({ success: true, data: { order: { status: "unknown" } } }),
    /unsupported status/,
  );
});

test("validates the phone format accepted by the B4 order endpoint", () => {
  assert.equal(isValidB4BuyerPhone("01712345678"), true);
  assert.equal(isValidB4BuyerPhone("0171234567"), false);
  assert.equal(isValidB4BuyerPhone("+8801712345678"), false);
});

test("builds only B4-supported list query parameters with server pagination", () => {
  const query = buildBuyerOrderQuery({
    search: "  KH-ORD  ",
    status: "confirmed",
    from: "2026-12-01",
    to: "2026-12-31",
    sort: "created-asc",
    page: 2,
  });
  assert.equal(
    query,
    "search=KH-ORD&status=confirmed&from=2026-12-01&to=2026-12-31&sort=created-asc&page=2&limit=9",
  );
  assert.equal(
    buildBuyerOrderQuery({}).toString(),
    "page=1&limit=9",
  );
});

test("derives totals only when the bounded order page contains the full history", () => {
  const paid = makeOrder({ status: "delivered", paymentStatus: "paid", quantityKg: 8 });
  const unpaid = makeOrder({ _id: "64b000000000000000000003", quantityKg: 5 });
  const full = parseBuyerOrderListResponse(
    makeList([paid, unpaid], { page: 1, limit: 100, total: 2, totalPages: 1 }),
  );
  assert.deepEqual(getBuyerOrderSummary(full), {
    totalOrders: 2,
    activeOrders: 0,
    purchasedKg: 8,
    completedOrders: 1,
    complete: true,
  });

  const partial = parseBuyerOrderListResponse(
    makeList([paid], { page: 1, limit: 100, total: 101, totalPages: 2 }),
  );
  assert.deepEqual(getBuyerOrderSummary(partial), {
    totalOrders: 101,
    activeOrders: null,
    purchasedKg: null,
    completedOrders: null,
    complete: false,
  });
});

test("retries preserve the exact B4 body and idempotency key", () => {
  const body = {
    batchId: "64b000000000000000000002",
    quantityKg: 10,
    buyerPhone: "01712345678",
    deliveryAddress: "Road 1",
    deliveryDistrict: "Dhaka",
  };
  const attempt = createBuyerOrderAttempt("4be2b8a8-8461-43f0-aaf3-65c2a02be871", body);
  const first = buyerOrderRequestOptions(attempt);
  const retry = buyerOrderRequestOptions(attempt);

  assert.deepEqual(first, retry);
  assert.equal(new Headers(first.headers).get("Idempotency-Key"), attempt.idempotencyKey);
  assert.deepEqual(first.body, body);
  assert.deepEqual(Object.keys(first.body as object).sort(), [
    "batchId",
    "buyerPhone",
    "deliveryAddress",
    "deliveryDistrict",
    "quantityKg",
  ]);
});

test("distinguishes safe same-key retries from definite stock or batch rejections", () => {
  const uncertain = getBuyerOrderRequestFailure(
    new ApiRequestError(503, "not ready", { code: "IDEMPOTENCY_INDEX_NOT_READY" }, "IDEMPOTENCY_INDEX_NOT_READY"),
  );
  assert.equal(uncertain.retrySameRequest, true);

  const stock = getBuyerOrderRequestFailure(
    new ApiRequestError(409, "insufficient", { code: "INSUFFICIENT_STOCK" }, "INSUFFICIENT_STOCK"),
  );
  assert.equal(stock.retrySameRequest, false);
  assert.match(stock.message, /stock/i);
});
