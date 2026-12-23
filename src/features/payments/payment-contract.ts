import {
  AuthTokenRetrievalError,
  ApiRequestError,
  type ProtectedApiRequestOptions,
} from "@/lib/api-client";

export const BUYER_PAYMENT_STATUSES = [
  "pending",
  "succeeded",
  "failed",
  "cancelled",
  "refund_pending",
  "refunded",
] as const;
export type BuyerPaymentStatus = (typeof BUYER_PAYMENT_STATUSES)[number];

export const PAYMENT_DISPLAY_STATES = [
  "processing",
  "confirmed",
  "failed",
  "cancelled",
  "refund_pending",
  "refunded",
] as const;
export type PaymentDisplayState = (typeof PAYMENT_DISPLAY_STATES)[number];

export const BUYER_PAYMENT_SORTS = ["created-desc", "created-asc"] as const;
export type BuyerPaymentSort = (typeof BUYER_PAYMENT_SORTS)[number];
export const BUYER_PAYMENT_PAGE_SIZE = 9;

export interface BuyerPayment {
  readonly _id: string;
  readonly paymentRef: string | null;
  readonly orderId: string;
  readonly orderRef: string | null;
  readonly batchId: string;
  readonly cropName: string;
  readonly orderAmountBdt: number;
  readonly amount: number;
  readonly currency: string;
  readonly status: BuyerPaymentStatus;
  readonly stripePaymentStatus: string | null;
  readonly paymentMethodType: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface BuyerPaymentSummary {
  readonly grossSuccessfulPaymentsBdt: number;
  readonly refundedBdt: number;
  readonly netCollectedBdt: number;
  readonly refundPendingBdt: number;
  readonly duplicateCaptureRefundPendingBdt: number;
  readonly totalRefundPendingBdt: number;
  readonly duplicateCaptureExposureBdt: number;
  readonly capturedAmountsByCurrency: Record<string, number>;
  readonly refundedAmountsByCurrency: Record<string, number>;
  readonly netCapturedAmountsByCurrency: Record<string, number>;
}

export interface BuyerPaymentListResponse {
  readonly items: readonly BuyerPayment[];
  readonly summary: BuyerPaymentSummary;
  readonly pagination: {
    readonly page: number;
    readonly limit: number;
    readonly total: number;
    readonly totalPages: number;
  };
}

export interface CheckoutPaymentResponse {
  readonly payment: {
    readonly _id: string;
    readonly paymentRef: string;
    readonly orderId: string;
    readonly orderRef: string | null;
    readonly status: BuyerPaymentStatus;
    readonly orderAmountBdt: number;
    readonly amount: number;
    readonly currency: string;
    readonly checkoutUrl: string;
    readonly expiresAt: string;
  };
  readonly reused: boolean;
}

export interface PaymentStatusResponse {
  readonly order: {
    readonly _id: string;
    readonly orderRef: string | null;
    readonly status: "pending" | "confirmed" | "dispatched" | "delivered" | "failed" | "cancelled";
    readonly paymentStatus: "unpaid" | "paid" | "refund_pending";
    readonly totalAmountBdt: number;
  };
  readonly payment: {
    readonly paymentRef: string | null;
    readonly status: BuyerPaymentStatus;
    readonly currency: string;
    readonly amount: number;
    readonly orderAmountBdt: number;
    readonly paymentMethodType: string | null;
  };
  readonly displayState: PaymentDisplayState;
  readonly checkedAt: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function requiredString(record: Record<string, unknown>, key: string): string {
  const value = record[key];
  if (typeof value !== "string" || value.trim() === "") {
    throw new TypeError(`The payment response is missing ${key}.`);
  }
  return value;
}

function nullableString(record: Record<string, unknown>, key: string): string | null {
  const value = record[key];
  if (value === null) return null;
  if (typeof value !== "string") throw new TypeError(`The payment response has an invalid ${key}.`);
  return value;
}

function optionalString(record: Record<string, unknown>, key: string): string | null {
  const value = record[key];
  if (value === undefined || value === null) return null;
  if (typeof value !== "string") throw new TypeError(`The payment response has an invalid ${key}.`);
  return value;
}

function requiredNumber(record: Record<string, unknown>, key: string): number {
  const value = record[key];
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0) {
    throw new TypeError(`The payment response has an invalid ${key}.`);
  }
  return value;
}

function responseData(value: unknown): Record<string, unknown> {
  if (!isRecord(value) || value.success !== true || !isRecord(value.data)) {
    throw new TypeError("The payment API returned an invalid response.");
  }
  return value.data;
}

function parsePaymentStatus(value: unknown): BuyerPaymentStatus {
  if (typeof value !== "string") {
    throw new TypeError("The payment response contains an unsupported status.");
  }
  const status = BUYER_PAYMENT_STATUSES.find((candidate) => candidate === value);
  if (!status) throw new TypeError("The payment response contains an unsupported status.");
  return status;
}

function parsePayment(value: unknown): BuyerPayment {
  if (!isRecord(value)) throw new TypeError("The payment response is invalid.");
  const createdAt = requiredString(value, "createdAt");
  const updatedAt = requiredString(value, "updatedAt");
  if (!Number.isFinite(Date.parse(createdAt)) || !Number.isFinite(Date.parse(updatedAt))) {
    throw new TypeError("The payment response contains an invalid date.");
  }
  return {
    _id: requiredString(value, "_id"),
    paymentRef: nullableString(value, "paymentRef"),
    orderId: requiredString(value, "orderId"),
    orderRef: nullableString(value, "orderRef"),
    batchId: requiredString(value, "batchId"),
    cropName: requiredString(value, "cropName"),
    orderAmountBdt: requiredNumber(value, "orderAmountBdt"),
    amount: requiredNumber(value, "amount"),
    currency: requiredString(value, "currency"),
    status: parsePaymentStatus(value.status),
    stripePaymentStatus: optionalString(value, "stripePaymentStatus"),
    paymentMethodType: optionalString(value, "paymentMethodType"),
    createdAt,
    updatedAt,
  };
}

function parseCurrencyRecord(value: unknown): Record<string, number> {
  if (!isRecord(value)) throw new TypeError("The payment summary currency data is invalid.");
  const result: Record<string, number> = {};
  for (const [currency, amount] of Object.entries(value)) {
    if (typeof amount !== "number" || !Number.isFinite(amount) || amount < 0) {
      throw new TypeError("The payment summary currency data is invalid.");
    }
    result[currency] = amount;
  }
  return result;
}

export function parseBuyerPaymentListResponse(value: unknown): BuyerPaymentListResponse {
  const data = responseData(value);
  if (!Array.isArray(data.items) || !isRecord(data.summary) || !isRecord(data.pagination)) {
    throw new TypeError("The payment list response is invalid.");
  }
  const summary = data.summary;
  const pagination = data.pagination;
  const page = requiredNumber(pagination, "page");
  const limit = requiredNumber(pagination, "limit");
  const total = requiredNumber(pagination, "total");
  const totalPages = requiredNumber(pagination, "totalPages");
  if (!Number.isSafeInteger(page) || !Number.isSafeInteger(limit) ||
      !Number.isSafeInteger(total) || !Number.isSafeInteger(totalPages) ||
      page < 1 || limit < 1) {
    throw new TypeError("The payment list pagination is invalid.");
  }
  return {
    items: data.items.map(parsePayment),
    summary: {
      grossSuccessfulPaymentsBdt: requiredNumber(summary, "grossSuccessfulPaymentsBdt"),
      refundedBdt: requiredNumber(summary, "refundedBdt"),
      netCollectedBdt: requiredNumber(summary, "netCollectedBdt"),
      refundPendingBdt: requiredNumber(summary, "refundPendingBdt"),
      duplicateCaptureRefundPendingBdt: requiredNumber(summary, "duplicateCaptureRefundPendingBdt"),
      totalRefundPendingBdt: requiredNumber(summary, "totalRefundPendingBdt"),
      duplicateCaptureExposureBdt: requiredNumber(summary, "duplicateCaptureExposureBdt"),
      capturedAmountsByCurrency: parseCurrencyRecord(summary.capturedAmountsByCurrency),
      refundedAmountsByCurrency: parseCurrencyRecord(summary.refundedAmountsByCurrency),
      netCapturedAmountsByCurrency: parseCurrencyRecord(summary.netCapturedAmountsByCurrency),
    },
    pagination: { page, limit, total, totalPages },
  };
}

export function parseCheckoutPaymentResponse(value: unknown): CheckoutPaymentResponse {
  const data = responseData(value);
  if (!isRecord(data.payment) || typeof data.reused !== "boolean") {
    throw new TypeError("The Checkout response is invalid.");
  }
  const payment = data.payment;
  const checkoutUrl = requiredString(payment, "checkoutUrl");
  let url: URL;
  try {
    url = new URL(checkoutUrl);
  } catch {
    throw new TypeError("The Checkout response contains an invalid URL.");
  }
  if (url.protocol !== "https:" || url.hostname !== "checkout.stripe.com") {
    throw new TypeError("The Checkout response contains an untrusted URL.");
  }
  return {
    reused: data.reused,
    payment: {
      _id: requiredString(payment, "_id"),
      paymentRef: requiredString(payment, "paymentRef"),
      orderId: requiredString(payment, "orderId"),
      orderRef: nullableString(payment, "orderRef"),
      status: parsePaymentStatus(payment.status),
      orderAmountBdt: requiredNumber(payment, "orderAmountBdt"),
      amount: requiredNumber(payment, "amount"),
      currency: requiredString(payment, "currency"),
      checkoutUrl: url.toString(),
      expiresAt: requiredString(payment, "expiresAt"),
    },
  };
}

export function parsePaymentStatusResponse(value: unknown): PaymentStatusResponse {
  const data = responseData(value);
  if (!isRecord(data.order) || !isRecord(data.payment) ||
      typeof data.checkedAt !== "string") {
    throw new TypeError("The payment status response is invalid.");
  }
  const order = data.order;
  const payment = data.payment;
  const displayState = data.displayState;
  if (typeof displayState !== "string" ||
      !PAYMENT_DISPLAY_STATES.some((state) => state === displayState)) {
    throw new TypeError("The payment status contains an unsupported state.");
  }
  const orderStatus = order.status;
  if (typeof orderStatus !== "string" ||
      !["pending", "confirmed", "dispatched", "delivered", "failed", "cancelled"].some((status) => status === orderStatus)) {
    throw new TypeError("The payment status contains an invalid order state.");
  }
  const orderPaymentStatus = order.paymentStatus;
  if (typeof orderPaymentStatus !== "string" ||
      !["unpaid", "paid", "refund_pending"].some((status) => status === orderPaymentStatus)) {
    throw new TypeError("The payment status contains an invalid payment state.");
  }
  const displayStateValue = PAYMENT_DISPLAY_STATES.find((state) => state === displayState);
  if (!displayStateValue) throw new TypeError("The payment status contains an unsupported state.");
  return {
    order: {
      _id: requiredString(order, "_id"),
      orderRef: nullableString(order, "orderRef"),
      status: orderStatus as PaymentStatusResponse["order"]["status"],
      paymentStatus: orderPaymentStatus as PaymentStatusResponse["order"]["paymentStatus"],
      totalAmountBdt: requiredNumber(order, "totalAmountBdt"),
    },
    payment: {
      paymentRef: nullableString(payment, "paymentRef"),
      status: parsePaymentStatus(payment.status),
      currency: requiredString(payment, "currency"),
      amount: requiredNumber(payment, "amount"),
      orderAmountBdt: requiredNumber(payment, "orderAmountBdt"),
      paymentMethodType: optionalString(payment, "paymentMethodType"),
    },
    displayState: displayStateValue,
    checkedAt: data.checkedAt,
  };
}

export function buildBuyerPaymentQuery(input: {
  readonly search?: string;
  readonly status?: BuyerPaymentStatus;
  readonly currency?: string;
  readonly from?: string;
  readonly to?: string;
  readonly sort?: BuyerPaymentSort;
  readonly page?: number;
  readonly limit?: number;
}): string {
  const query = new URLSearchParams();
  if (input.search?.trim()) query.set("search", input.search.trim());
  if (input.status) query.set("status", input.status);
  if (input.currency) query.set("currency", input.currency);
  if (input.from) query.set("from", input.from);
  if (input.to) query.set("to", input.to);
  if (input.sort && input.sort !== "created-desc") query.set("sort", input.sort);
  query.set("page", String(input.page ?? 1));
  query.set("limit", String(input.limit ?? BUYER_PAYMENT_PAGE_SIZE));
  return query.toString();
}

export function checkoutRequestOptions(): ProtectedApiRequestOptions {
  return { method: "POST" };
}

export function getCheckoutFailure(error: unknown): {
  readonly code: string | undefined;
  readonly message: string;
  readonly retryable: boolean;
} {
  if (error instanceof AuthTokenRetrievalError) {
    return {
      code: "AUTHENTICATION_REQUIRED",
      message: "Your session could not be verified. Sign in again before continuing payment.",
      retryable: false,
    };
  }
  if (!(error instanceof ApiRequestError)) {
    return {
      code: "CHECKOUT_UNCERTAIN",
      message: "We could not confirm the Checkout session. The existing unpaid order is preserved.",
      retryable: true,
    };
  }
  if (error.status >= 500 || error.code === "PAYMENT_CONFIGURATION_MISSING" ||
      error.code === "PAYMENT_ACCOUNT_NOT_ELIGIBLE" ||
      error.code === "PAYMENTS_UNAVAILABLE" ||
      error.code === "CHECKOUT_RECONCILIATION_REQUIRED") {
    return {
      code: error.code,
      message:
        "Secure Checkout is currently unavailable. Your unpaid order is preserved; no payment was processed.",
      retryable: true,
    };
  }
  return { code: error.code, message: error.message, retryable: false };
}
