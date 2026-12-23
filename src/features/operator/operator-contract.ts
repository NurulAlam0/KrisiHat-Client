export type BatchStatus = "open" | "dispatched" | "delivered" | "cancelled";
export type OrderStatus = "pending" | "confirmed" | "dispatched" | "delivered" | "failed" | "cancelled";
export type OrderPaymentStatus = "unpaid" | "paid" | "refund_pending";

export interface OperatorBatch {
  readonly _id: string;
  readonly batchRef: string;
  readonly cropId: string;
  readonly cropName: string;
  readonly category: string;
  readonly title: string;
  readonly description: string;
  readonly image: string;
  readonly district: string;
  readonly harvestDate: string;
  readonly totalKg: number;
  readonly availableKg: number;
  readonly soldKg: number;
  readonly pricePerKg: number;
  readonly minOrderKg: number;
  readonly deliveryCharge: number;
  readonly status: BatchStatus;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface OperatorStats {
  readonly batchCounts: {
    readonly total: number;
    readonly open: number;
    readonly dispatched: number;
    readonly delivered: number;
    readonly cancelled: number;
  };
  readonly inventory: {
    readonly totalKg: number;
    readonly availableKg: number;
    readonly soldKg: number;
  };
  readonly orders: {
    readonly total: number;
    readonly pending: number;
    readonly confirmed: number;
    readonly dispatched: number;
    readonly delivered: number;
    readonly cancelled: number;
    readonly failed: number;
  };
  readonly revenue: {
    readonly available?: boolean;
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
    readonly currency: "BDT";
  };
  readonly recentBatches: readonly Record<string, unknown>[];
  readonly recentOrders: readonly Record<string, unknown>[];
}

export interface OperatorBatchListResponse {
  readonly items: readonly OperatorBatch[];
  readonly pagination: { readonly page: number; readonly limit: number; readonly total: number; readonly totalPages: number };
}

export interface OperatorOrder {
  readonly _id: string;
  readonly orderRef: string;
  readonly buyerName: string;
  readonly buyerEmail: string;
  readonly buyerPhone: string;
  readonly deliveryAddress: string;
  readonly deliveryDistrict: string;
  readonly quantityKg: number;
  readonly totalAmount: number;
  readonly status: OrderStatus;
  readonly paymentStatus: OrderPaymentStatus;
  readonly payment: null | {
    readonly status: "pending" | "succeeded" | "failed" | "cancelled" | "refund_pending" | "refunded";
    readonly paymentMethodType: string | null;
  };
  readonly createdAt: string;
}

export interface OperatorOrderListResponse {
  readonly summary: {
    readonly totalOrders: number;
    readonly activeOrders: number;
    readonly excludedOrders: number;
    readonly soldKg: number;
    readonly availableKg: number;
    readonly unpaidPendingKg: number;
    readonly grossSuccessfulPaymentsBdt: number;
    readonly refundedBdt: number;
    readonly netCollectedBdt: number;
    readonly refundPendingBdt: number;
    readonly duplicateCaptureRefundPendingBdt: number;
    readonly totalRefundPendingBdt: number;
    readonly duplicateCaptureExposureBdt: number;
  };
  readonly items: readonly OperatorOrder[];
  readonly pagination: { readonly page: number; readonly limit: number; readonly total: number; readonly totalPages: number };
}

export interface ActiveCrop {
  readonly _id: string;
  readonly name: string;
  readonly category: string;
  readonly isActive: boolean;
}

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function text(value: unknown, key: string): string {
  if (typeof value !== "string" || value.trim() === "") throw new TypeError(`Missing ${key}`);
  return value;
}

function number(value: unknown, key: string): number {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0) throw new TypeError(`Invalid ${key}`);
  return value;
}

export function parseOperatorStats(value: unknown): OperatorStats {
  if (!record(value) || value.success !== true || !record(value.data)) throw new TypeError("Invalid operator stats");
  const data = value.data;
  for (const key of ["batchCounts", "inventory", "orders", "revenue"]) {
    if (!record(data[key])) throw new TypeError(`Invalid operator stats ${key}`);
  }
  const batchCounts = data.batchCounts as Record<string, unknown>;
  const inventory = data.inventory as Record<string, unknown>;
  const orders = data.orders as Record<string, unknown>;
  const revenue = data.revenue as Record<string, unknown>;
  const available = revenue.available;
  return {
    batchCounts: {
      total: number(batchCounts.total, "total"),
      open: number(batchCounts.open, "open"),
      dispatched: number(batchCounts.dispatched, "dispatched"),
      delivered: number(batchCounts.delivered, "delivered"),
      cancelled: number(batchCounts.cancelled, "cancelled"),
    },
    inventory: {
      totalKg: number(inventory.totalKg, "totalKg"),
      availableKg: number(inventory.availableKg, "availableKg"),
      soldKg: number(inventory.soldKg, "soldKg"),
    },
    orders: {
      total: number(orders.total, "orders total"),
      pending: number(orders.pending, "pending"),
      confirmed: number(orders.confirmed, "confirmed"),
      dispatched: number(orders.dispatched, "dispatched"),
      delivered: number(orders.delivered, "delivered"),
      cancelled: number(orders.cancelled, "cancelled"),
      failed: number(orders.failed, "failed"),
    },
    revenue: {
      ...(typeof available === "boolean" ? { available } : {}),
      grossSuccessfulPaymentsBdt: number(revenue.grossSuccessfulPaymentsBdt, "gross revenue"),
      refundedBdt: number(revenue.refundedBdt, "refunded"),
      netCollectedBdt: number(revenue.netCollectedBdt, "net revenue"),
      refundPendingBdt: number(revenue.refundPendingBdt, "refund pending"),
      duplicateCaptureRefundPendingBdt: number(revenue.duplicateCaptureRefundPendingBdt, "duplicate refund pending"),
      totalRefundPendingBdt: number(revenue.totalRefundPendingBdt, "total refund pending"),
      duplicateCaptureExposureBdt: number(revenue.duplicateCaptureExposureBdt, "duplicate exposure"),
      capturedAmountsByCurrency: record(revenue.capturedAmountsByCurrency) ? revenue.capturedAmountsByCurrency as Record<string, number> : {},
      refundedAmountsByCurrency: record(revenue.refundedAmountsByCurrency) ? revenue.refundedAmountsByCurrency as Record<string, number> : {},
      netCapturedAmountsByCurrency: record(revenue.netCapturedAmountsByCurrency) ? revenue.netCapturedAmountsByCurrency as Record<string, number> : {},
      currency: "BDT",
    },
    recentBatches: Array.isArray(data.recentBatches) ? data.recentBatches as readonly Record<string, unknown>[] : [],
    recentOrders: Array.isArray(data.recentOrders) ? data.recentOrders as readonly Record<string, unknown>[] : [],
  };
}

export function parseOperatorBatchList(value: unknown): OperatorBatchListResponse {
  if (!record(value) || value.success !== true || !record(value.data)) throw new TypeError("Invalid batch list");
  const data = value.data;
  if (!Array.isArray(data.items) || !record(data.pagination)) throw new TypeError("Invalid batch pagination");
  const items = data.items.map((item) => {
    if (!record(item)) throw new TypeError("Invalid batch");
    const status = item.status;
    if (typeof status !== "string" || !["open", "dispatched", "delivered", "cancelled"].includes(status)) throw new TypeError("Invalid batch status");
    return {
      _id: text(item._id, "_id"),
      batchRef: text(item.batchRef, "batchRef"),
      cropId: text(item.cropId, "cropId"),
      cropName: text(item.cropName, "cropName"),
      category: text(item.category, "category"),
      title: text(item.title, "title"),
      description: text(item.description, "description"),
      image: text(item.image, "image"),
      district: text(item.district, "district"),
      harvestDate: text(item.harvestDate, "harvestDate"),
      totalKg: number(item.totalKg, "totalKg"),
      availableKg: number(item.availableKg, "availableKg"),
      soldKg: number(item.soldKg, "soldKg"),
      pricePerKg: number(item.pricePerKg, "pricePerKg"),
      minOrderKg: number(item.minOrderKg, "minOrderKg"),
      deliveryCharge: number(item.deliveryCharge, "deliveryCharge"),
      status: status as BatchStatus,
      createdAt: text(item.createdAt, "createdAt"),
      updatedAt: text(item.updatedAt, "updatedAt"),
    };
  });
  const pagination = data.pagination;
  return {
    items,
    pagination: {
      page: number(pagination.page, "page"),
      limit: number(pagination.limit, "limit"),
      total: number(pagination.total, "total"),
      totalPages: number(pagination.totalPages, "totalPages"),
    },
  };
}

export function parseActiveCrops(value: unknown): ActiveCrop[] {
  if (!record(value) || value.success !== true || !record(value.data) || !Array.isArray(value.data.items)) throw new TypeError("Invalid crop list");
  return value.data.items.flatMap((item) => {
    if (!record(item) || item.isActive !== true) return [];
    return [{
      _id: text(item._id, "_id"),
      name: text(item.name, "name"),
      category: text(item.category, "category"),
      isActive: true,
    }];
  });
}

export function parseOperatorOrderList(value: unknown): OperatorOrderListResponse {
  if (!record(value) || value.success !== true || !record(value.data)) throw new TypeError("Invalid batch orders");
  const data = value.data;
  if (!record(data.summary) || !Array.isArray(data.items) || !record(data.pagination)) throw new TypeError("Invalid batch order response");
  const summary = data.summary;
  const items = data.items.map((item) => {
    if (!record(item)) throw new TypeError("Invalid batch order");
    const status = item.status;
    const paymentStatus = item.paymentStatus;
    if (typeof status !== "string" || !["pending", "confirmed", "dispatched", "delivered", "failed", "cancelled"].includes(status)) throw new TypeError("Invalid order status");
    if (typeof paymentStatus !== "string" || !["unpaid", "paid", "refund_pending"].includes(paymentStatus)) throw new TypeError("Invalid payment status");
    let payment: OperatorOrder["payment"] = null;
    if (record(item.payment)) {
      const paymentStatusValue = text(item.payment.status, "payment status");
      if (!["pending", "succeeded", "failed", "cancelled", "refund_pending", "refunded"].includes(paymentStatusValue)) {
        throw new TypeError("Invalid payment status");
      }
      payment = {
        status: paymentStatusValue as "pending" | "succeeded" | "failed" | "cancelled" | "refund_pending" | "refunded",
        paymentMethodType: typeof item.payment.paymentMethodType === "string" ? item.payment.paymentMethodType : null,
      };
    }
    return {
      _id: text(item._id, "_id"),
      orderRef: text(item.orderRef, "orderRef"),
      buyerName: text(item.buyerName, "buyerName"),
      buyerEmail: text(item.buyerEmail, "buyerEmail"),
      buyerPhone: text(item.buyerPhone, "buyerPhone"),
      deliveryAddress: text(item.deliveryAddress, "deliveryAddress"),
      deliveryDistrict: text(item.deliveryDistrict, "deliveryDistrict"),
      quantityKg: number(item.quantityKg, "quantityKg"),
      totalAmount: number(item.totalAmount, "totalAmount"),
      status: status as OrderStatus,
      paymentStatus: paymentStatus as OrderPaymentStatus,
      payment,
      createdAt: text(item.createdAt, "createdAt"),
    };
  });
  const pagination = data.pagination;
  return {
    summary: {
      totalOrders: number(summary.totalOrders, "totalOrders"),
      activeOrders: number(summary.activeOrders, "activeOrders"),
      excludedOrders: number(summary.excludedOrders, "excludedOrders"),
      soldKg: number(summary.soldKg, "soldKg"),
      availableKg: number(summary.availableKg, "availableKg"),
      unpaidPendingKg: number(summary.unpaidPendingKg, "unpaidPendingKg"),
      grossSuccessfulPaymentsBdt: number(summary.grossSuccessfulPaymentsBdt, "grossSuccessfulPaymentsBdt"),
      refundedBdt: number(summary.refundedBdt, "refundedBdt"),
      netCollectedBdt: number(summary.netCollectedBdt, "netCollectedBdt"),
      refundPendingBdt: number(summary.refundPendingBdt, "refundPendingBdt"),
      duplicateCaptureRefundPendingBdt: number(summary.duplicateCaptureRefundPendingBdt, "duplicateCaptureRefundPendingBdt"),
      totalRefundPendingBdt: number(summary.totalRefundPendingBdt, "totalRefundPendingBdt"),
      duplicateCaptureExposureBdt: number(summary.duplicateCaptureExposureBdt, "duplicateCaptureExposureBdt"),
    },
    items,
    pagination: {
      page: number(pagination.page, "page"),
      limit: number(pagination.limit, "limit"),
      total: number(pagination.total, "total"),
      totalPages: number(pagination.totalPages, "totalPages"),
    },
  };
}
