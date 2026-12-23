import test from "node:test";
import assert from "node:assert/strict";
import {
  buildBuyerPaymentQuery,
  parseBuyerPaymentListResponse,
  parseCheckoutPaymentResponse,
  parsePaymentStatusResponse,
} from "../../src/features/payments/payment-contract";

test("buyer payment list parses real B5 pagination and canonical BDT summary", () => {
  const parsed = parseBuyerPaymentListResponse({
    success: true,
    data: {
      items: [{
        _id: "507f1f77bcf86cd799439011",
        paymentRef: "KH-PAY-2027-ABCDEFGH",
        orderId: "507f1f77bcf86cd799439012",
        orderRef: "KH-ORD-2027-ABCDEFGH",
        batchId: "507f1f77bcf86cd799439013",
        cropName: "Mango",
        orderAmountBdt: 510,
        amount: 51000,
        currency: "bdt",
        status: "succeeded",
        stripePaymentStatus: "paid",
        paymentMethodType: "card",
        createdAt: "2027-01-01T10:00:00.000Z",
        updatedAt: "2027-01-01T10:01:00.000Z",
      }],
      summary: {
        grossSuccessfulPaymentsBdt: 510,
        refundedBdt: 0,
        netCollectedBdt: 510,
        refundPendingBdt: 0,
        duplicateCaptureRefundPendingBdt: 0,
        totalRefundPendingBdt: 0,
        duplicateCaptureExposureBdt: 0,
        capturedAmountsByCurrency: { bdt: 51000 },
        refundedAmountsByCurrency: {},
        netCapturedAmountsByCurrency: { bdt: 51000 },
      },
      pagination: { page: 1, limit: 9, total: 1, totalPages: 1 },
    },
  });
  assert.equal(parsed.items[0]?.paymentRef, "KH-PAY-2027-ABCDEFGH");
  assert.equal(parsed.summary.netCollectedBdt, 510);
  assert.equal(parsed.summary.capturedAmountsByCurrency.bdt, 51000);
});

test("payment query validates and builds supported filters", () => {
  assert.equal(
    buildBuyerPaymentQuery({
      search: "KH-PAY",
      status: "refund_pending",
      currency: "bdt",
      sort: "created-asc",
      page: 3,
    }),
    "search=KH-PAY&status=refund_pending&currency=bdt&sort=created-asc&page=3&limit=9",
  );
});

test("Checkout parser accepts only HTTPS Stripe Checkout URLs", () => {
  const checkout = parseCheckoutPaymentResponse({
    success: true,
    data: {
      reused: false,
      payment: {
        _id: "507f1f77bcf86cd799439011",
        paymentRef: "KH-PAY-2027-ABCDEFGH",
        orderId: "507f1f77bcf86cd799439012",
        orderRef: "KH-ORD-2027-ABCDEFGH",
        status: "pending",
        orderAmountBdt: 510,
        amount: 51000,
        currency: "bdt",
        checkoutUrl: "https://checkout.stripe.com/c/pay/test",
        expiresAt: "2027-01-01T11:00:00.000Z",
      },
    },
  });
  assert.equal(checkout.reused, false);
  assert.throws(() =>
    parseCheckoutPaymentResponse({
      success: true,
      data: {
        reused: false,
        payment: {
          ...checkout.payment,
          checkoutUrl: "https://evil.example/pay",
        },
      },
    }),
  );
});

test("payment status parser uses only persisted display state", () => {
  const status = parsePaymentStatusResponse({
    success: true,
    data: {
      order: {
        _id: "507f1f77bcf86cd799439012",
        orderRef: "KH-ORD-2027-ABCDEFGH",
        status: "confirmed",
        paymentStatus: "paid",
        totalAmountBdt: 510,
      },
      payment: {
        paymentRef: "KH-PAY-2027-ABCDEFGH",
        status: "succeeded",
        currency: "bdt",
        amount: 51000,
        orderAmountBdt: 510,
        paymentMethodType: "card",
      },
      displayState: "confirmed",
      checkedAt: "2027-01-01T10:05:00.000Z",
    },
  });
  assert.equal(status.displayState, "confirmed");
  assert.equal(status.order.status, "confirmed");
});
