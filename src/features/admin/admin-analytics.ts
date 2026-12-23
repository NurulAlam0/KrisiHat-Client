/**
 * Client-side dashboard analytics.
 *
 * The admin stats endpoint reports canonical totals but does not break revenue
 * down by month, crop category or farm, and `server/` is out of scope for this
 * work. These helpers rebuild those breakdowns from the admin payment list and
 * batch list instead, using the same revenue rule as the server so the cards
 * never invent money.
 */

/** Upper bound of payment rows scanned before the breakdowns are refused. */
export const ANALYTICS_MAX_PAYMENTS = 1000;

/** Fields the breakdowns need from a payment row. */
export interface RevenuePayment {
  readonly batchId: string;
  readonly cropName: string;
  readonly orderAmountBdt: number;
  readonly status: string;
  readonly captureDisposition: string | null;
  readonly createdAt: string;
}

/** Fields the breakdowns need from a batch row. */
export interface RevenueBatch {
  readonly _id: string;
  readonly cropName: string;
  readonly category: string;
  readonly farmName: string;
}

export interface RevenueBreakdownRow {
  readonly label: string;
  readonly amountBdt: number;
}

export interface MonthlyRevenueRow {
  readonly month: string;
  readonly amountBdt: number;
}

export interface AdminAnalytics {
  /** Payments counted inside the reporting window. */
  readonly countedPayments: number;
  readonly scannedPayments: number;
  /** False when the payment list was capped, so totals would be partial. */
  readonly complete: boolean;
  readonly monthlyRevenue: readonly MonthlyRevenueRow[];
  readonly revenueByCategory: readonly RevenueBreakdownRow[];
  readonly topFarmerGroups: readonly RevenueBreakdownRow[];
}

/**
 * Mirrors the server revenue summary: only captured payments that are not
 * duplicate captures count. Pending, failed, refunded and duplicate rows are
 * excluded so a breakdown sum can never exceed collected money.
 */
export function isRevenuePayment(payment: RevenuePayment): boolean {
  return payment.status === "succeeded" && payment.captureDisposition !== "duplicate_capture";
}

/** `YYYY-MM-DD…` → `YYYY-MM`, the bucket used by every chart on the page. */
function monthOf(isoTimestamp: string): string {
  return isoTimestamp.slice(0, 7);
}

function toSortedRows(values: ReadonlyMap<string, number>): RevenueBreakdownRow[] {
  return [...values.entries()]
    .map(([label, amountBdt]) => ({ label, amountBdt }))
    .filter((row) => row.amountBdt > 0)
    .sort((left, right) => right.amountBdt - left.amountBdt || left.label.localeCompare(right.label));
}

/**
 * Aggregates revenue for the reporting window (the months reported by
 * `admin/stats`) across month, crop category and farm. Payments outside the
 * window are ignored so every chart sums to the same total.
 */
export function buildAdminAnalytics(input: {
  readonly payments: readonly RevenuePayment[];
  readonly batches: readonly RevenueBatch[];
  readonly months: readonly string[];
}): AdminAnalytics {
  const { payments, batches, months } = input;
  const window = new Set(months);
  const batchById = new Map(batches.map((batch) => [batch._id, batch]));
  const categoryByCrop = new Map<string, string>();
  for (const batch of batches) {
    if (!categoryByCrop.has(batch.cropName)) categoryByCrop.set(batch.cropName, batch.category);
  }

  const byMonth = new Map<string, number>(months.map((month) => [month, 0]));
  const byCategory = new Map<string, number>();
  const byFarm = new Map<string, number>();
  let countedPayments = 0;

  for (const payment of payments) {
    const month = monthOf(payment.createdAt);
    if (!window.has(month) || !isRevenuePayment(payment)) continue;
    countedPayments += 1;
    const amountBdt = payment.orderAmountBdt;
    byMonth.set(month, (byMonth.get(month) ?? 0) + amountBdt);

    const batch = batchById.get(payment.batchId);
    const category = batch?.category ?? categoryByCrop.get(payment.cropName) ?? "Other";
    byCategory.set(category, (byCategory.get(category) ?? 0) + amountBdt);

    const farm = batch?.farmName.trim() || "Unassigned farm";
    byFarm.set(farm, (byFarm.get(farm) ?? 0) + amountBdt);
  }

  return {
    countedPayments,
    scannedPayments: payments.length,
    complete: payments.length < ANALYTICS_MAX_PAYMENTS,
    monthlyRevenue: months.map((month) => ({ month, amountBdt: byMonth.get(month) ?? 0 })),
    revenueByCategory: toSortedRows(byCategory),
    topFarmerGroups: toSortedRows(byFarm).slice(0, 5),
  };
}
