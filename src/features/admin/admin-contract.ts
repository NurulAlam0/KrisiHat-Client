export interface AdminStats {
  users: { total: number; buyers: number; operators: number; admins: number; pendingOperators: number };
  batches: { total: number; open: number; dispatched: number; delivered: number; cancelled: number };
  orders: { total: number; pending: number; confirmed: number; dispatched: number; delivered: number; failed: number; cancelled: number };
  revenue: {
    available: boolean;
    grossSuccessfulPaymentsBdt: number;
    refundedBdt: number;
    netCollectedBdt: number;
    refundPendingBdt: number;
    duplicateCaptureRefundPendingBdt: number;
    totalRefundPendingBdt: number;
    duplicateCaptureExposureBdt: number;
    capturedAmountsByCurrency: Record<string, number>;
    refundedAmountsByCurrency: Record<string, number>;
    netCapturedAmountsByCurrency: Record<string, number>;
  };
  ordersOverTime: readonly { month: string; count: number }[];
}

export interface AdminCrop {
  _id: string;
  name: string;
  category: string;
  image: string;
  season: string;
  description: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AdminUser {
  _id: string;
  name: string;
  email: string;
  role: "user" | "operator" | "admin";
  phone?: string;
  district?: string;
  farmName?: string;
  isVerified: boolean;
  createdAt: string;
}

export interface AdminBatch {
  _id: string;
  batchRef: string;
  cropId: string;
  cropName: string;
  category: string;
  title: string;
  description: string;
  image: string;
  district: string;
  harvestDate: string;
  operatorName: string;
  farmName: string;
  operatorVerified: boolean;
  totalKg: number;
  availableKg: number;
  soldKg: number;
  pricePerKg: number;
  minOrderKg: number;
  deliveryCharge: number;
  status: "open" | "dispatched" | "delivered" | "cancelled";
  createdAt: string;
  updatedAt: string;
}

export interface AdminPayment {
  _id: string;
  paymentRef: string | null;
  orderId: string;
  orderRef: string | null;
  batchId: string;
  batchRef: string | null;
  batchTitle: string | null;
  cropName: string;
  orderAmountBdt: number;
  amount: number;
  currency: string;
  status: "pending" | "succeeded" | "failed" | "cancelled" | "refund_pending" | "refunded";
  captureDisposition: string | null;
  refundReason: string | null;
  stripeCheckoutSessionId: string | null;
  stripePaymentIntentId: string | null;
  stripePaymentStatus: string | null;
  paymentMethodType: string | null;
  stripeRefundId: string | null;
  createdAt: string;
  updatedAt: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function num(value: unknown): number {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0) throw new TypeError("Invalid numeric API value.");
  return value;
}
function str(value: unknown): string {
  if (typeof value !== "string") throw new TypeError("Invalid string API value.");
  return value;
}
function responseData(value: unknown): Record<string, unknown> {
  if (!isRecord(value) || value.success !== true || !isRecord(value.data)) throw new TypeError("Invalid API envelope.");
  return value.data;
}

export function parseAdminStats(value: unknown): AdminStats {
  const data = responseData(value);
  if (!isRecord(data.users) || !isRecord(data.batches) || !isRecord(data.orders) ||
      !isRecord(data.revenue) || !Array.isArray(data.ordersOverTime)) throw new TypeError("Invalid admin stats.");
  const users = data.users, batches = data.batches, orders = data.orders, revenue = data.revenue;
  return {
    users: { total: num(users.total), buyers: num(users.buyers), operators: num(users.operators), admins: num(users.admins), pendingOperators: num(users.pendingOperators) },
    batches: { total: num(batches.total), open: num(batches.open), dispatched: num(batches.dispatched), delivered: num(batches.delivered), cancelled: num(batches.cancelled) },
    orders: { total: num(orders.total), pending: num(orders.pending), confirmed: num(orders.confirmed), dispatched: num(orders.dispatched), delivered: num(orders.delivered), failed: num(orders.failed), cancelled: num(orders.cancelled) },
    revenue: {
      available: typeof revenue.available === "boolean" ? revenue.available : true,
      grossSuccessfulPaymentsBdt: num(revenue.grossSuccessfulPaymentsBdt),
      refundedBdt: num(revenue.refundedBdt),
      netCollectedBdt: num(revenue.netCollectedBdt),
      refundPendingBdt: num(revenue.refundPendingBdt),
      duplicateCaptureRefundPendingBdt: num(revenue.duplicateCaptureRefundPendingBdt),
      totalRefundPendingBdt: num(revenue.totalRefundPendingBdt),
      duplicateCaptureExposureBdt: num(revenue.duplicateCaptureExposureBdt),
      capturedAmountsByCurrency: isRecord(revenue.capturedAmountsByCurrency) ? revenue.capturedAmountsByCurrency as Record<string, number> : {},
      refundedAmountsByCurrency: isRecord(revenue.refundedAmountsByCurrency) ? revenue.refundedAmountsByCurrency as Record<string, number> : {},
      netCapturedAmountsByCurrency: isRecord(revenue.netCapturedAmountsByCurrency) ? revenue.netCapturedAmountsByCurrency as Record<string, number> : {},
    },
    ordersOverTime: data.ordersOverTime.flatMap((row) => isRecord(row) && typeof row.month === "string" && typeof row.count === "number"
      ? [{ month: row.month, count: row.count }] : []),
  };
}

export function parseList<T>(value: unknown, parser: (row: Record<string, unknown>) => T): {
  items: T[]; pagination: { page: number; limit: number; total: number; totalPages: number };
} {
  const data = responseData(value);
  if (!Array.isArray(data.items) || !isRecord(data.pagination)) throw new TypeError("Invalid paginated response.");
  const pagination = data.pagination;
  return {
    items: data.items.flatMap((row) => isRecord(row) ? [parser(row)] : []),
    pagination: { page: num(pagination.page), limit: num(pagination.limit), total: num(pagination.total), totalPages: num(pagination.totalPages) },
  };
}

export function parseAdminCrop(row: Record<string, unknown>): AdminCrop {
  return {
    _id: str(row._id), name: str(row.name), category: str(row.category), image: str(row.image),
    season: str(row.season), description: str(row.description),
    isActive: row.isActive === true, createdAt: str(row.createdAt), updatedAt: str(row.updatedAt),
  };
}
