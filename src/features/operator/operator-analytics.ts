import type { IconName } from "@/components/ui/icons";

/**
 * Client-side operator dashboard analytics.
 *
 * `GET /operator/stats` reports canonical totals but has no monthly, per-order
 * or inventory-value breakdown, and `server/` is out of scope for this work.
 * These helpers rebuild those numbers from the operator's batch list and each
 * batch's order list instead. Every figure is derived from scanned rows only;
 * when a scan hits its cap the flags say so and the page shows an honest
 * unavailable state instead of a partial total.
 */

/** Upper bound of batch rows scanned before inventory value is refused. */
export const OPERATOR_ANALYTICS_MAX_BATCHES = 50;
/** Upper bound of order rows scanned before order-derived figures are refused. */
export const OPERATOR_ANALYTICS_MAX_ORDERS = 1000;
/** Months charted on the monthly performance card. */
export const OPERATOR_REPORT_MONTHS = 6;

const DAY_MS = 86_400_000;

/** Fields the breakdowns need from a batch row. */
export interface AnalyticsBatch {
  readonly _id: string;
  readonly status: string;
  readonly harvestDate: string;
  readonly availableKg: number;
  readonly pricePerKg: number;
}

/** Fields the breakdowns need from an order row. */
export interface AnalyticsOrder {
  readonly buyerEmail: string;
  readonly totalAmount: number;
  readonly status: string;
  readonly paymentStatus: string;
  readonly createdAt: string;
}

export interface MonthlyOrderRow {
  readonly month: string;
  readonly count: number;
}

export interface OperatorAnalytics {
  readonly batchesComplete: boolean;
  readonly ordersComplete: boolean;
  readonly scannedBatches: number;
  readonly scannedOrders: number;
  /** Null when the batch scan was capped, so a total would understate stock. */
  readonly inventoryValueBdt: number | null;
  /** Null when no countable orders exist or the order scan was capped. */
  readonly averageOrderBdt: number | null;
  /** Null when the order scan was capped, so the month would understate earnings. */
  readonly monthlyEarningsBdt: number | null;
  /** Null when capped or fewer than two distinct buyers have ordered. */
  readonly retentionPercent: number | null;
  readonly monthlyOrders: readonly MonthlyOrderRow[];
}

/**
 * Orders that still represent demand: cancelled and failed pre-orders are
 * excluded from averages, retention and the monthly chart.
 */
export function isCountableOrder(order: AnalyticsOrder): boolean {
  return order.status !== "cancelled" && order.status !== "failed";
}

function pad(month: number): string {
  return String(month).padStart(2, "0");
}

/** `new Date()` → `2026-12`, in the viewer's local time zone. */
export function monthKey(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}`;
}

/** `["2026-07", …, "2026-12"]` — the oldest month first. */
export function lastMonths(now: Date, count: number): string[] {
  const months: string[] = [];
  for (let offset = count - 1; offset >= 0; offset -= 1) {
    const date = new Date(now.getFullYear(), now.getMonth() - offset, 1);
    months.push(monthKey(date));
  }
  return months;
}

export function buildOperatorAnalytics(input: {
  readonly batches: readonly AnalyticsBatch[];
  readonly orders: readonly AnalyticsOrder[];
  readonly batchesComplete: boolean;
  readonly ordersComplete: boolean;
  readonly now: Date;
}): OperatorAnalytics {
  const { batches, orders, now } = input;
  const batchesComplete = input.batchesComplete && batches.length < OPERATOR_ANALYTICS_MAX_BATCHES;
  const ordersComplete = input.ordersComplete && orders.length < OPERATOR_ANALYTICS_MAX_ORDERS;

  const inventoryValueBdt = batchesComplete
    ? batches
        .filter((batch) => batch.status !== "cancelled")
        .reduce((sum, batch) => sum + batch.availableKg * batch.pricePerKg, 0)
    : null;

  const countable = orders.filter(isCountableOrder);
  const averageOrderBdt = ordersComplete && countable.length > 0
    ? countable.reduce((sum, order) => sum + order.totalAmount, 0) / countable.length
    : null;

  const currentMonth = monthKey(now);
  const monthlyEarningsBdt = ordersComplete
    ? countable
        .filter((order) => order.paymentStatus === "paid" && monthKey(new Date(order.createdAt)) === currentMonth)
        .reduce((sum, order) => sum + order.totalAmount, 0)
    : null;

  let retentionPercent: number | null = null;
  if (ordersComplete) {
    const byBuyer = new Map<string, number>();
    for (const order of countable) {
      const key = order.buyerEmail.trim().toLowerCase();
      if (key === "") continue;
      byBuyer.set(key, (byBuyer.get(key) ?? 0) + 1);
    }
    if (byBuyer.size >= 2) {
      const repeat = [...byBuyer.values()].filter((count) => count >= 2).length;
      retentionPercent = Math.round((repeat / byBuyer.size) * 100);
    }
  }

  const monthlyOrders = lastMonths(now, OPERATOR_REPORT_MONTHS).map((month) => ({
    month,
    count: countable.filter((order) => monthKey(new Date(order.createdAt)) === month).length,
  }));

  return {
    batchesComplete,
    ordersComplete,
    scannedBatches: batches.length,
    scannedOrders: orders.length,
    inventoryValueBdt,
    averageOrderBdt,
    monthlyEarningsBdt,
    retentionPercent,
    monthlyOrders,
  };
}

/** A single actionable item on the Daily Tasks card. */
export interface DailyTask {
  readonly key: string;
  readonly icon: IconName;
  readonly title: string;
  readonly detail: string;
  readonly href: string;
}

function plural(count: number, noun: string): string {
  return `${count} ${noun}${count === 1 ? "" : "s"}`;
}

/**
 * Derives the operator's next actions from real state: unconfirmed pre-orders,
 * batches in transit, harvests landing within seven days and open batches that
 * have sold out. Tasks are returned in priority order, at most four.
 */
export function buildDailyTasks(input: {
  readonly batchCounts: { readonly total: number; readonly open: number; readonly dispatched: number };
  readonly orders: { readonly pending: number };
  readonly batches: readonly AnalyticsBatch[];
  readonly now: Date;
}): DailyTask[] {
  const { batchCounts, orders, batches, now } = input;
  const tasks: DailyTask[] = [];

  if (orders.pending > 0) {
    tasks.push({
      key: "pending-orders",
      icon: "receipt_long",
      title: "Confirm pending pre-orders",
      detail: `${plural(orders.pending, "pre-order")} awaiting confirmation`,
      href: "/dashboard/operator/my-batches",
    });
  }

  if (batchCounts.dispatched > 0) {
    tasks.push({
      key: "dispatched-batches",
      icon: "local_shipping",
      title: "Update dispatched batches",
      detail: `${plural(batchCounts.dispatched, "batch")} in transit`,
      href: "/dashboard/operator/my-batches?status=dispatched",
    });
  }

  const harvestSoon = batches.filter((batch) => {
    if (batch.status !== "open") return false;
    const timestamp = new Date(batch.harvestDate).getTime();
    if (Number.isNaN(timestamp)) return false;
    const days = (timestamp - now.getTime()) / DAY_MS;
    return days >= 0 && days <= 7;
  });
  if (harvestSoon.length > 0) {
    tasks.push({
      key: "harvest-soon",
      icon: "agriculture",
      title: "Prepare for harvest",
      detail: `${plural(harvestSoon.length, "batch")} harvest within 7 days`,
      href: "/dashboard/operator/my-batches",
    });
  }

  const soldOut = batches.filter((batch) => batch.status === "open" && batch.availableKg === 0);
  if (soldOut.length > 0) {
    tasks.push({
      key: "sold-out",
      icon: "inventory_2",
      title: "Review sold-out batches",
      detail: `${plural(soldOut.length, "batch")} open with no stock left`,
      href: "/dashboard/operator/my-batches?status=open",
    });
  }

  return tasks.slice(0, 4);
}
