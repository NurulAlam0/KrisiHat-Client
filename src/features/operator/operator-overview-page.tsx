"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icons";
import { protectedApiRequest } from "@/lib/api-client";
import { formatBdt } from "@/lib/format";
import { OperatorDashboardGuard, OperatorDashboardShell } from "./operator-shell";
import { parseOperatorStats, type OperatorStats } from "./operator-contract";
import {
  OPERATOR_ANALYTICS_MAX_BATCHES,
  OPERATOR_ANALYTICS_MAX_ORDERS,
  buildDailyTasks,
  buildOperatorAnalytics,
  type AnalyticsBatch,
  type AnalyticsOrder,
  type DailyTask,
  type OperatorAnalytics,
} from "./operator-analytics";
import { parseOperatorBatchList, parseOperatorOrderList } from "./operator-contract";
import {
  AnalyticsCard,
  AnalyticsEmpty,
  BarChart,
  compactCount,
  DonutGauge,
  KpiCard,
  MetricList,
  monthLabel,
  StatusBreakdown,
} from "@/components/ui/analytics-charts";
import { useTranslation } from "@/i18n/use-translation";

const PAGE_SIZE = 100;

function isAbort(error: unknown): boolean {
  return error instanceof DOMException && error.name === "AbortError";
}

function greetingFor(hour: number): string {
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

function toAnalyticsBatch(batch: {
  readonly _id: string;
  readonly status: string;
  readonly harvestDate: string;
  readonly availableKg: number;
  readonly pricePerKg: number;
}): AnalyticsBatch {
  return {
    _id: batch._id,
    status: batch.status,
    harvestDate: batch.harvestDate,
    availableKg: batch.availableKg,
    pricePerKg: batch.pricePerKg,
  };
}

function toAnalyticsOrder(order: {
  readonly buyerEmail: string;
  readonly totalAmount: number;
  readonly status: string;
  readonly paymentStatus: string;
  readonly createdAt: string;
}): AnalyticsOrder {
  return {
    buyerEmail: order.buyerEmail,
    totalAmount: order.totalAmount,
    status: order.status,
    paymentStatus: order.paymentStatus,
    createdAt: order.createdAt,
  };
}

/** Walks every page of the operator's batch list, up to the scan cap. */
async function fetchAllBatches(signal: AbortSignal): Promise<{ rows: AnalyticsBatch[]; complete: boolean }> {
  const rows: AnalyticsBatch[] = [];
  let reachedEnd = false;
  for (let page = 1; page <= 20; page += 1) {
    const value = await protectedApiRequest<unknown>(`operator/batches?limit=${PAGE_SIZE}&page=${page}`, { signal });
    const parsed = parseOperatorBatchList(value);
    rows.push(...parsed.items.map(toAnalyticsBatch));
    if (page >= parsed.pagination.totalPages) {
      reachedEnd = true;
      break;
    }
    if (rows.length >= OPERATOR_ANALYTICS_MAX_BATCHES) break;
  }
  return { rows, complete: reachedEnd && rows.length < OPERATOR_ANALYTICS_MAX_BATCHES };
}

/**
 * Fetches each batch's first page of orders. A batch with more orders than one
 * page, a failed request or a capped total marks the scan incomplete so the
 * page shows unavailable instead of a partial figure.
 */
async function fetchAllOrders(
  batches: readonly AnalyticsBatch[],
  signal: AbortSignal,
): Promise<{ rows: AnalyticsOrder[]; complete: boolean }> {
  const rows: AnalyticsOrder[] = [];
  let complete = batches.length < OPERATOR_ANALYTICS_MAX_BATCHES;
  for (const batch of batches) {
    if (rows.length >= OPERATOR_ANALYTICS_MAX_ORDERS) {
      complete = false;
      break;
    }
    try {
      const value = await protectedApiRequest<unknown>(
        `batches/${encodeURIComponent(batch._id)}/orders?limit=${PAGE_SIZE}&page=1`,
        { signal },
      );
      const parsed = parseOperatorOrderList(value);
      rows.push(...parsed.items.map(toAnalyticsOrder));
      if (parsed.pagination.total > parsed.items.length) complete = false;
    } catch (error) {
      if (isAbort(error)) throw error;
      complete = false;
    }
  }
  if (rows.length >= OPERATOR_ANALYTICS_MAX_ORDERS) complete = false;
  return { rows, complete };
}

function TaskRow({ task }: { task: DailyTask }) {
  return (
    <li>
      <Link
        href={task.href}
        className="group flex items-center gap-3.5 border-b border-outline-variant py-3.5 last:border-b-0"
      >
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded bg-primary-container text-on-primary-container">
          <Icon name={task.icon} className="h-5 w-5" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-title text-title-md group-hover:text-primary">{task.title}</span>
          <span className="block truncate font-body text-body-sm text-on-surface-variant">{task.detail}</span>
        </span>
        <Icon name="arrow_forward" className="h-5 w-5 shrink-0 text-outline transition-transform group-hover:translate-x-0.5" />
      </Link>
    </li>
  );
}

function ChartSkeleton() {
  return <div className="h-44 animate-pulse rounded bg-surface-container" />;
}

export function OperatorOverviewPage() {
  const { t } = useTranslation();
  const [load, setLoad] = useState<"loading" | "error" | "success">("loading");
  const [stats, setStats] = useState<OperatorStats | null>(null);
  const [analytics, setAnalytics] = useState<OperatorAnalytics | null>(null);
  const [analyticsError, setAnalyticsError] = useState(false);
  const [tasks, setTasks] = useState<DailyTask[]>([]);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    (async () => {
      let parsed: OperatorStats;
      try {
        parsed = parseOperatorStats(await protectedApiRequest<unknown>("operator/stats", { signal }));
      } catch (error) {
        if (!isAbort(error)) setLoad("error");
        return;
      }
      setStats(parsed);
      setLoad("success");

      const now = new Date();
      try {
        const batchScan = await fetchAllBatches(signal);
        const orderScan = await fetchAllOrders(batchScan.rows, signal);
        setAnalytics(
          buildOperatorAnalytics({
            batches: batchScan.rows,
            orders: orderScan.rows,
            batchesComplete: batchScan.complete,
            ordersComplete: orderScan.complete,
            now,
          }),
        );
        setTasks(
          buildDailyTasks({
            batchCounts: parsed.batchCounts,
            orders: parsed.orders,
            batches: batchScan.rows,
            now,
          }),
        );
        setAnalyticsError(false);
      } catch (error) {
        if (isAbort(error)) return;
        setAnalyticsError(true);
        // Task prompts that only need the stats payload still render.
        setTasks(
          buildDailyTasks({
            batchCounts: parsed.batchCounts,
            orders: parsed.orders,
            batches: [],
            now,
          }),
        );
      }
    })();
    return () => controller.abort();
  }, [retry]);

  /** Order-derived figures render an honest state when the scan was capped. */
  const orderView = (render: (value: OperatorAnalytics) => ReactNode): ReactNode => {
    if (analyticsError) {
      return <AnalyticsEmpty title="Breakdown unavailable" hint="The batch order lists could not be loaded right now." />;
    }
    if (!analytics) return <ChartSkeleton />;
    if (!analytics.ordersComplete) {
      return (
        <AnalyticsEmpty
          title="Breakdown unavailable"
          hint={`More than ${OPERATOR_ANALYTICS_MAX_ORDERS} orders — a partial total would be misleading.`}
        />
      );
    }
    return render(analytics);
  };

  const inventoryValueView = (): string => {
    if (analyticsError || !analytics) return "Unavailable";
    if (!analytics.batchesComplete || analytics.inventoryValueBdt === null) return "Unavailable";
    return formatBdt(analytics.inventoryValueBdt);
  };

  /** Order-derived money figures, or null while loading/capped/failed. */
  const orderMoney = analytics !== null && !analyticsError && analytics.ordersComplete ? analytics : null;
  const moneyView = (pick: (value: OperatorAnalytics) => number | null): string => {
    const picked = orderMoney === null ? null : pick(orderMoney);
    return picked === null ? "Unavailable" : formatBdt(picked);
  };

  const revenueAvailable = stats?.revenue.available !== false;

  return (
    <OperatorDashboardGuard>
      <OperatorDashboardShell>
        <main
          id="main-content"
          className="mx-auto flex w-full max-w-[1160px] flex-1 flex-col gap-6 px-page-margin py-6 lg:px-10 lg:py-8"
        >
          {load === "loading" ? (
            <div role="status" className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {Array.from({ length: 4 }, (_, index) => (
                <div key={index} className="h-28 animate-pulse rounded-md bg-surface-container" />
              ))}
              <div className="h-72 animate-pulse rounded-md bg-surface-container sm:col-span-2 lg:col-span-4" />
            </div>
          ) : load === "error" ? (
            <div className="flex flex-col items-center gap-3 rounded-md border border-outline-variant py-12">
              <Icon name="error_outline" className="h-7 w-7 text-error" />
              <h2 className="font-headline text-headline-sm">Could not load dashboard statistics</h2>
              <Button variant="outline" onClick={() => setRetry((value) => value + 1)}>
                <Icon name="refresh" className="h-[18px] w-[18px]" /> Retry
              </Button>
            </div>
          ) : stats ? (
            <>
              <header className="flex flex-col gap-1">
                <h2 className="font-headline text-headline-md">{t("operator.title")}</h2>
                <p className="font-body text-body-md text-on-surface-variant">
                  {greetingFor(new Date().getHours())}! Here&apos;s what&apos;s happening with your harvest batches today.
                </p>
              </header>

              <section aria-label="Daily tasks and performance" className="grid grid-cols-1 gap-5 lg:grid-cols-12">
                <AnalyticsCard
                  title={t("operator.dailyTasks")}
                  subtitle={t("operator.actionItemsDerivedFromLiveBatches")}
                  className="lg:col-span-7"
                >
                  {tasks.length > 0 ? (
                    <ul className="flex flex-1 flex-col justify-center">
                      {tasks.map((task) => (
                        <TaskRow key={task.key} task={task} />
                      ))}
                    </ul>
                  ) : (
                    <AnalyticsEmpty title="All caught up" hint="No pending actions — your batches are up to date." />
                  )}
                </AnalyticsCard>

                <AnalyticsCard
                  title={t("operator.performance")}
                  subtitle={t("operator.orderHealthAcrossAllBatches")}
                  className="lg:col-span-5"
                >
                  <MetricList
                    rows={[
                      {
                        label: "Avg. Response Time",
                        value: "—",
                        hint: "Not tracked yet — no status timestamps are recorded.",
                      },
                      {
                        label: "Order Fulfillment",
                        value:
                          stats.orders.total - stats.orders.cancelled > 0
                            ? `${Math.round((stats.orders.delivered / (stats.orders.total - stats.orders.cancelled)) * 100)}%`
                            : "—",
                        hint: `${stats.orders.delivered} of ${Math.max(0, stats.orders.total - stats.orders.cancelled)} non-cancelled orders delivered`,
                      },
                      {
                        label: "Customer Retention",
                        value: analytics && analytics.ordersComplete && analytics.retentionPercent !== null
                          ? `${analytics.retentionPercent}%`
                          : "—",
                        hint: "Buyers who ordered more than once",
                      },
                    ]}
                  />
                </AnalyticsCard>
              </section>

              <AnalyticsCard
                title={t("operator.totalInventory")}
                subtitle={t("operator.stockAcrossAllHarvestBatches")}
                footer={`Inventory value: ${inventoryValueView()} — available stock at listed prices.`}
              >
                <div className="flex flex-col gap-5">
                  <StatusBreakdown
                    ariaLabel="Inventory split between sold and available stock"
                    segments={[
                      { key: "sold", label: "Sold (kg)", className: "bg-secondary" },
                      { key: "available", label: "Available (kg)", className: "bg-primary" },
                    ]}
                    counts={{ sold: stats.inventory.soldKg, available: stats.inventory.availableKg }}
                  />
                  <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                    {[
                      { label: "Total stock", value: `${stats.inventory.totalKg.toLocaleString("en-US")} kg` },
                      { label: "Sold", value: `${stats.inventory.soldKg.toLocaleString("en-US")} kg` },
                      { label: "Available", value: `${stats.inventory.availableKg.toLocaleString("en-US")} kg` },
                      { label: "Batches", value: `${stats.batchCounts.open} open of ${stats.batchCounts.total}` },
                    ].map((item) => (
                      <div key={item.label}>
                        <dt className="font-label text-label-md text-on-surface-variant">{item.label}</dt>
                        <dd className="font-title text-title-lg tabular-nums">{item.value}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
              </AnalyticsCard>

              <section aria-label="Performance over time" className="grid grid-cols-1 gap-5 lg:grid-cols-12">
                <AnalyticsCard
                  title={t("operator.monthlyPerformance")}
                  subtitle={`Pre-orders created per month, last 6 months`}
                  className="lg:col-span-7"
                  footer="Cancelled and failed pre-orders are excluded."
                >
                  {orderView((value) => (
                    <BarChart
                      ariaLabel="Pre-orders created per month"
                      toneClassName="bg-secondary"
                      formatAxis={compactCount}
                      rows={value.monthlyOrders.map((row) => ({
                        label: monthLabel(row.month),
                        value: row.count,
                        valueLabel: `${row.count} ${row.count === 1 ? "order" : "orders"}`,
                      }))}
                    />
                  ))}
                </AnalyticsCard>

                <AnalyticsCard
                  title={t("operator.fulfillmentRate")}
                  subtitle={t("operator.shareOfNonCancelledOrdersDelivered")}
                  className="lg:col-span-5"
                >
                  <DonutGauge
                    percent={
                      stats.orders.total - stats.orders.cancelled > 0
                        ? (stats.orders.delivered / (stats.orders.total - stats.orders.cancelled)) * 100
                        : 0
                    }
                    label="Delivered"
                    caption={
                      stats.orders.total - stats.orders.cancelled > 0
                        ? `${stats.orders.delivered} of ${stats.orders.total - stats.orders.cancelled} orders fulfilled`
                        : "No non-cancelled orders yet."
                    }
                  />
                </AnalyticsCard>
              </section>

              <section aria-label="Tracking status" className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                <KpiCard
                  label={t("operator.qualityCheck")}
                  value="Unavailable"
                  hint="Not tracked yet — no batch inspection records exist."
                  icon="fact_check"
                />
                <KpiCard
                  label={t("operator.buyerSatisfaction")}
                  value="Unavailable"
                  hint="Not tracked yet — buyers cannot rate orders yet."
                  icon="group"
                />
              </section>

              <section aria-label="Financial summary" className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
                <KpiCard
                  label={t("operator.totalRevenue")}
                  value={revenueAvailable ? formatBdt(stats.revenue.netCollectedBdt) : "Unavailable"}
                  hint="Net collected from valid payments"
                  icon="payments"
                  accent
                />
                <KpiCard
                  label={t("operator.monthlyEarnings")}
                  value={moneyView((value) => value.monthlyEarningsBdt)}
                  hint="Paid pre-orders created this month"
                  icon="receipt_long"
                />
                <KpiCard
                  label={t("operator.averageOrder")}
                  value={moneyView((value) => value.averageOrderBdt)}
                  hint="Mean value of non-cancelled pre-orders"
                  icon="shopping_bag"
                />
                <KpiCard
                  label={t("operator.inventoryValue")}
                  value={inventoryValueView()}
                  hint="Available stock at listed prices"
                  icon="inventory_2"
                />
              </section>

              {!revenueAvailable ? (
                <div
                  role="status"
                  className="rounded-md border border-tertiary/40 bg-tertiary-container/60 p-4 font-body text-body-sm text-on-tertiary-container"
                >
                  Revenue is unavailable because canonical payment reconciliation is unresolved. No financial total is
                  shown.
                </div>
              ) : null}

              <section className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                <AnalyticsCard title={t("operator.recentBatches")} subtitle={t("operator.yourLatestHarvestBatches")}>
                  {stats.recentBatches.length ? (
                    <ul className="flex flex-1 flex-col justify-center divide-y divide-outline-variant">
                      {stats.recentBatches.map((batch, index) => (
                        <li key={String(batch._id ?? index)} className="flex justify-between gap-3 py-3 font-body text-body-sm">
                          <span className="min-w-0 truncate">{String(batch.title ?? "Harvest batch")}</span>
                          <span className="shrink-0 text-on-surface-variant">{String(batch.status ?? "")}</span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <AnalyticsEmpty title="No batches yet" hint="Create your first batch to start taking pre-orders." />
                  )}
                  <Link href="/dashboard/operator/my-batches" className="mt-4 font-label text-label-md text-primary">
                    {t("operator.viewAll")}
                  </Link>
                </AnalyticsCard>

                <AnalyticsCard title={t("operator.recentPreOrders")} subtitle={t("operator.latestBuyerPreOrders")}>
                  {stats.recentOrders.length ? (
                    <ul className="flex flex-1 flex-col justify-center divide-y divide-outline-variant">
                      {stats.recentOrders.map((order, index) => (
                        <li key={String(order._id ?? index)} className="flex justify-between gap-3 py-3 font-body text-body-sm">
                          <span className="min-w-0 truncate">{String(order.orderRef ?? "Order")}</span>
                          <span className="shrink-0 text-on-surface-variant">{String(order.status ?? "")}</span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <AnalyticsEmpty title="No pre-orders yet" hint="Pre-orders appear once buyers reserve your stock." />
                  )}
                  <Link href="/dashboard/operator/my-batches" className="mt-4 font-label text-label-md text-primary">
                    {t("operator.manage")}
                  </Link>
                </AnalyticsCard>
              </section>
            </>
          ) : null}
        </main>
      </OperatorDashboardShell>
    </OperatorDashboardGuard>
  );
}
