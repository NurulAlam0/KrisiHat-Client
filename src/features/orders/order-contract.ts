import {
  ApiRequestError,
  AuthTokenRetrievalError,
  type ProtectedApiRequestOptions,
} from "@/lib/api-client";

export const BUYER_ORDER_STATUSES = [
  "pending",
  "confirmed",
  "dispatched",
  "delivered",
  "cancelled",
  "failed",
] as const;
export type BuyerOrderStatus = (typeof BUYER_ORDER_STATUSES)[number];

export const BUYER_PAYMENT_STATUSES = [
  "unpaid",
  "paid",
  "refund_pending",
] as const;
export type BuyerPaymentStatus = (typeof BUYER_PAYMENT_STATUSES)[number];

export const BUYER_ORDER_SORTS = [
  "created-desc",
  "created-asc",
  "harvest-asc",
] as const;
export type BuyerOrderSort = (typeof BUYER_ORDER_SORTS)[number];

export const BUYER_ORDER_PAGE_SIZE = 9;
export const BUYER_ORDER_SUMMARY_LIMIT = 100;
export const BUYER_ORDERS_UPDATED_EVENT = "krishihaat:buyer-orders-updated";

export function isValidB4BuyerPhone(value: string): boolean {
  return /^01[3-9]\d{8}$/.test(value.trim());
}

export interface BuyerOrder {
  readonly _id: string;
  readonly orderRef: string | null;
  readonly batchId: string;
  readonly batchRef: string | null;
  readonly batchTitle: string;
  readonly cropName: string;
  readonly image: string;
  readonly harvestDate: string;
  readonly farmName: string;
  readonly quantityKg: number;
  readonly pricePerKg: number;
  readonly deliveryCharge: number;
  readonly totalAmount: number;
  readonly status: BuyerOrderStatus;
  readonly paymentStatus: BuyerPaymentStatus;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly buyerName?: string;
  readonly buyerPhone?: string;
  readonly deliveryAddress?: string;
  readonly deliveryDistrict?: string;
}

export interface BuyerOrderListResponse {
  readonly items: readonly BuyerOrder[];
  readonly pagination: {
    readonly page: number;
    readonly limit: number;
    readonly total: number;
    readonly totalPages: number;
  };
}

export interface BuyerOrderCreateBody {
  readonly batchId: string;
  readonly quantityKg: number;
  readonly buyerPhone: string;
  readonly deliveryAddress: string;
  readonly deliveryDistrict: string;
}

export interface BuyerOrderCreateAttempt {
  readonly idempotencyKey: string;
  readonly body: BuyerOrderCreateBody;
}

export interface BuyerOrderRequestFailure {
  readonly message: string;
  readonly retrySameRequest: boolean;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function requiredString(record: Record<string, unknown>, key: string): string {
  const value = record[key];
  if (typeof value !== "string" || value.trim() === "") {
    throw new TypeError(`The order response is missing ${key}.`);
  }
  return value;
}

function nullableString(record: Record<string, unknown>, key: string): string | null {
  const value = record[key];
  if (value === null) return null;
  if (typeof value !== "string") {
    throw new TypeError(`The order response has an invalid ${key}.`);
  }
  return value;
}

function optionalString(
  record: Record<string, unknown>,
  key: string,
): string | undefined {
  const value = record[key];
  if (value === undefined) return undefined;
  if (typeof value !== "string") {
    throw new TypeError(`The order response has an invalid ${key}.`);
  }
  return value;
}

function requiredNumber(record: Record<string, unknown>, key: string): number {
  const value = record[key];
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0) {
    throw new TypeError(`The order response has an invalid ${key}.`);
  }
  return value;
}

function isOrderStatus(value: unknown): value is BuyerOrderStatus {
  return BUYER_ORDER_STATUSES.some((status) => status === value);
}

function isPaymentStatus(value: unknown): value is BuyerPaymentStatus {
  return BUYER_PAYMENT_STATUSES.some((status) => status === value);
}

function parseOrder(value: unknown): BuyerOrder {
  if (!isRecord(value)) throw new TypeError("The order response is invalid.");

  const status = value.status;
  const paymentStatus = value.paymentStatus;
  if (!isOrderStatus(status) || !isPaymentStatus(paymentStatus)) {
    throw new TypeError("The order response contains an unsupported status.");
  }

  const harvestDate = requiredString(value, "harvestDate");
  const createdAt = requiredString(value, "createdAt");
  const updatedAt = requiredString(value, "updatedAt");
  const buyerName = optionalString(value, "buyerName");
  const buyerPhone = optionalString(value, "buyerPhone");
  const deliveryAddress = optionalString(value, "deliveryAddress");
  const deliveryDistrict = optionalString(value, "deliveryDistrict");
  if (
    !Number.isFinite(Date.parse(harvestDate)) ||
    !Number.isFinite(Date.parse(createdAt)) ||
    !Number.isFinite(Date.parse(updatedAt))
  ) {
    throw new TypeError("The order response contains an invalid date.");
  }

  return {
    _id: requiredString(value, "_id"),
    orderRef: nullableString(value, "orderRef"),
    batchId: requiredString(value, "batchId"),
    batchRef: nullableString(value, "batchRef"),
    batchTitle: requiredString(value, "batchTitle"),
    cropName: requiredString(value, "cropName"),
    image: requiredString(value, "image"),
    harvestDate,
    farmName: requiredString(value, "farmName"),
    quantityKg: requiredNumber(value, "quantityKg"),
    pricePerKg: requiredNumber(value, "pricePerKg"),
    deliveryCharge: requiredNumber(value, "deliveryCharge"),
    totalAmount: requiredNumber(value, "totalAmount"),
    status,
    paymentStatus,
    createdAt,
    updatedAt,
    ...(buyerName === undefined ? {} : { buyerName }),
    ...(buyerPhone === undefined ? {} : { buyerPhone }),
    ...(deliveryAddress === undefined ? {} : { deliveryAddress }),
    ...(deliveryDistrict === undefined ? {} : { deliveryDistrict }),
  };
}

function responseData(value: unknown): Record<string, unknown> {
  if (!isRecord(value) || value.success !== true || !isRecord(value.data)) {
    throw new TypeError("The order API returned an invalid response.");
  }
  return value.data;
}

export function parseBuyerOrderListResponse(value: unknown): BuyerOrderListResponse {
  const data = responseData(value);
  if (!Array.isArray(data.items) || !isRecord(data.pagination)) {
    throw new TypeError("The order list response is invalid.");
  }
  const pagination = data.pagination;
  const page = requiredNumber(pagination, "page");
  const limit = requiredNumber(pagination, "limit");
  const total = requiredNumber(pagination, "total");
  const totalPages = requiredNumber(pagination, "totalPages");
  if (
    !Number.isSafeInteger(page) ||
    !Number.isSafeInteger(limit) ||
    !Number.isSafeInteger(total) ||
    !Number.isSafeInteger(totalPages) ||
    page < 1 ||
    limit < 1
  ) {
    throw new TypeError("The order list pagination is invalid.");
  }
  return {
    items: data.items.map(parseOrder),
    pagination: { page, limit, total, totalPages },
  };
}

export function parseBuyerOrderCreateResponse(value: unknown): BuyerOrder {
  const data = responseData(value);
  return parseOrder(data.order);
}

export function parseBuyerOrderDetailsResponse(value: unknown): {
  readonly order: BuyerOrder;
  readonly paymentCount: number;
} {
  const data = responseData(value);
  if (!Array.isArray(data.payments)) {
    throw new TypeError("The order details response is invalid.");
  }
  return { order: parseOrder(data.order), paymentCount: data.payments.length };
}

export function buildBuyerOrderQuery(input: {
  readonly search?: string;
  readonly status?: BuyerOrderStatus;
  readonly paymentStatus?: BuyerPaymentStatus;
  readonly from?: string;
  readonly to?: string;
  readonly sort?: BuyerOrderSort;
  readonly page?: number;
  readonly limit?: number;
}): string {
  const query = new URLSearchParams();
  const search = input.search?.trim();
  if (search) query.set("search", search);
  if (input.status) query.set("status", input.status);
  if (input.paymentStatus) query.set("paymentStatus", input.paymentStatus);
  if (input.from) query.set("from", input.from);
  if (input.to) query.set("to", input.to);
  if (input.sort && input.sort !== "created-desc") query.set("sort", input.sort);
  query.set("page", String(input.page ?? 1));
  query.set("limit", String(input.limit ?? BUYER_ORDER_PAGE_SIZE));
  return query.toString();
}

export function getBuyerOrderSummary(response: BuyerOrderListResponse): {
  readonly totalOrders: number;
  readonly activeOrders: number | null;
  readonly purchasedKg: number | null;
  readonly completedOrders: number | null;
  readonly complete: boolean;
} {
  const complete =
    response.pagination.page === 1 &&
    response.pagination.total === response.items.length;
  if (!complete) {
    return {
      totalOrders: response.pagination.total,
      activeOrders: null,
      purchasedKg: null,
      completedOrders: null,
      complete: false,
    };
  }
  return {
    totalOrders: response.pagination.total,
    activeOrders: response.items.filter(
      (order) => order.status === "confirmed" || order.status === "dispatched",
    ).length,
    purchasedKg: response.items
      .filter((order) => order.paymentStatus === "paid")
      .reduce((total, order) => total + order.quantityKg, 0),
    completedOrders: response.items.filter((order) => order.status === "delivered").length,
    complete: true,
  };
}

export function createBuyerOrderAttempt(
  idempotencyKey: string,
  body: BuyerOrderCreateBody,
): BuyerOrderCreateAttempt {
  return {
    idempotencyKey,
    body: {
      batchId: body.batchId,
      quantityKg: body.quantityKg,
      buyerPhone: body.buyerPhone,
      deliveryAddress: body.deliveryAddress,
      deliveryDistrict: body.deliveryDistrict,
    },
  };
}

export function buyerOrderRequestOptions(
  attempt: BuyerOrderCreateAttempt,
): ProtectedApiRequestOptions {
  return {
    method: "POST",
    headers: { "Idempotency-Key": attempt.idempotencyKey },
    body: attempt.body,
  };
}

export function getBuyerOrderRequestFailure(
  error: unknown,
): BuyerOrderRequestFailure {
  if (error instanceof AuthTokenRetrievalError) {
    return {
      message: "Your session could not be verified. Sign in again before placing this order.",
      retrySameRequest: false,
    };
  }
  if (!(error instanceof ApiRequestError)) {
    return {
      message:
        "We could not confirm whether your order was created. Retry safely; the same request details will be reused.",
      retrySameRequest: true,
    };
  }
  if (error.code === "IDEMPOTENCY_INDEX_NOT_READY") {
    return {
      message:
        "Order creation is temporarily unavailable until the server is ready. You can safely retry this same request.",
      retrySameRequest: true,
    };
  }
  if (error.code === "INSUFFICIENT_STOCK") {
    return {
      message:
        "There is no longer enough stock for this quantity. Refresh the batch and choose a smaller amount.",
      retrySameRequest: false,
    };
  }
  if (error.code === "BATCH_UNAVAILABLE" || error.code === "NOT_FOUND") {
    return {
      message: "This batch is no longer available for new orders.",
      retrySameRequest: false,
    };
  }
  if (error.status >= 500 || error.code === "DEPENDENCY_UNAVAILABLE") {
    return {
      message:
        "We could not confirm whether your order was created. Retry safely; the same request details will be reused.",
      retrySameRequest: true,
    };
  }
  if (error.status === 401) {
    return {
      message: "Your sign-in has expired. Sign in again before placing this order.",
      retrySameRequest: false,
    };
  }
  if (error.status === 403) {
    return {
      message: "Only buyer accounts can place orders.",
      retrySameRequest: false,
    };
  }
  return {
    message: error.message,
    retrySameRequest: false,
  };
}
