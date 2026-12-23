"use client";

import { useEffect, useState, type ReactNode } from "react";
import { Icon } from "@/components/ui/icons";
import { Button } from "@/components/ui/button";
import { protectedApiRequest } from "@/lib/api-client";
import { formatBdt } from "@/features/batches/batch-display";
import { AdminDashboardGuard, AdminDashboardShell } from "./admin-shell";
import { parseAdminStats, type AdminStats } from "./admin-contract";
import {
  ANALYTICS_MAX_PAYMENTS,
  buildAdminAnalytics,
  type AdminAnalytics,
  type RevenueBatch,
  type RevenuePayment,
} from "./admin-analytics";
import {
  AnalyticsCard,
  AnalyticsEmpty,
  BarChart,
  BATCH_STATUS_SEGMENTS,
  KpiCard,
  ORDER_STATUS_SEGMENTS,
  RankedRevenueList,
  StatusBreakdown,
  compactCount,
  monthLabel,
} from "@/components/ui/analytics-charts";
import { useTranslation } from "@/i18n/use-translation";

const REPORT_MONTHS = 12;
const PAGE_SIZE = 100;
const MAX_PAGES = 50;

function isAbort(error: unknown): boolean {
  return error instanceof DOMException && error.name === "AbortError";
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function readPage(value: unknown): { items: readonly unknown[]; totalPages: number } {
  const data = asRecord(asRecord(value)?.data);
  const items = data?.items;
  const totalPages = asRecord(data?.pagination)?.totalPages;
  if (!Array.isArray(items) || typeof totalPages !== "number") throw new TypeError("Invalid list response.");
  return { items, totalPages };
}

function toRevenuePayment(row: unknown): RevenuePayment | null {
  const data = asRecord(row);
  if (
    !data ||
    typeof data.orderAmountBdt !== "number" ||
    typeof data.batchId !== "string" ||
    typeof data.cropName !== "string" ||
    typeof data.status !== "string" ||
    typeof data.createdAt !== "string"
  ) {
    return null;
  }
  return {
    batchId: data.batchId,
    cropName: data.cropName,
    orderAmountBdt: data.orderAmountBdt,
    status: data.status,
    captureDisposition: typeof data.captureDisposition === "string" ? data.captureDisposition : null,
    createdAt: data.createdAt,
  };
}

function toRevenueBatch(row: unknown): RevenueBatch | null {
  const data = asRecord(row);
  if (
    !data ||
    typeof data._id !== "string" ||
    typeof data.cropName !== "string" ||
    typeof data.category !== "string" ||
    typeof data.farmName !== "string"
  ) {
    return null;
  }
  return { _id: data._id, cropName: data.cropName, category: data.category, farmName: data.farmName };
}

/** Walks every page of a list endpoint so the breakdowns cover all records. */
async function fetchAll<T>(
  path: string,
  toRow: (row: unknown) => T | null,
  signal: AbortSignal,
): Promise<T[]> {
  const rows: T[] = [];
  for (let page = 1; page <= MAX_PAGES; page += 1) {
    const value = await protectedApiRequest<unknown>(`${path}?limit=${PAGE_SIZE}&page=${page}`, { signal });
    const { items, totalPages } = readPage(value);
    rows.push(...items.map(toRow).filter((row): row is T => row !== null));
    if (page >= totalPages || rows.length >= ANALYTICS_MAX_PAYMENTS) break;
  }
  return rows;
}

function ChartSkeleton() {
  return <div className="h-44 animate-pulse rounded bg-surface-container" />;
}

export function AdminOverviewPage() {
  const { t } = useTranslation();
  const [load, setLoad] = useState<"loading" | "error" | "success">("loading");
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [analytics, setAnalytics] = useState<AdminAnalytics | null>(null);
  const [analyticsError, setAnalyticsError] = useState(false);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    (async () => {
      let parsed: AdminStats;
      try {
        parsed = parseAdminStats(await protectedApiRequest<unknown>(`admin/stats?months=${REPORT_MONTHS}`, { signal }));
      } catch (error) {
        if (!isAbort(error)) setLoad("error");
        return;
      }
      setStats(parsed);
      setLoad("success");

      try {
        const months = parsed.ordersOverTime.map((row) => row.month);
        const [payments, batches] = await Promise.all([
          fetchAll("admin/payments", toRevenuePayment, signal),
          fetchAll("admin/batches", toRevenueBatch, signal),
        ]);
        setAnalytics(buildAdminAnalytics({ payments, batches, months }));
        setAnalyticsError(false);
      } catch (error) {
        if (!isAbort(error)) setAnalyticsError(true);
      }
    })();
    return () => controller.abort();
  }, [retry]);

  /** Revenue cards render an honest state instead of partial or fake numbers. */
  const revenueView = (render: (value: AdminAnalytics) => ReactNode): ReactNode => {
    if (analyticsError) {
      return <AnalyticsEmpty title="Breakdowns unavailable" hint="The payment list could not be loaded right now." />;
    }
    if (!analytics) return <ChartSkeleton />;
    if (!analytics.complete) {
      return (
        <AnalyticsEmpty
          title="Breakdown unavailable"
          hint={`More than ${ANALYTICS_MAX_PAYMENTS} payments — a partial total would be misleading.`}
        />
      );
    }
    if (analytics.countedPayments === 0) {
      return (
        <AnalyticsEmpty
          title="No revenue recorded yet"
          hint="Breakdowns appear after the first successful payment."
        />
      );
    }
    return render(analytics);
  };

  return (
    <AdminDashboardGuard>
      <AdminDashboardShell>
        <main
          id="main-content"
          className="mx-auto flex w-full max-w-[1160px] flex-1 flex-col gap-6 px-page-margin py-6 lg:px-10 lg:py-8"
        >
          <header className="flex flex-col gap-1">
            <h2 className="font-headline text-headline-md">{t("admin.platformAnalytics")}</h2>
            <p className="font-body text-body-md text-on-surface-variant">
              {t("admin.platformAnalyticsSubtitle")}
            </p>
          </header>

          {load === "loading" ? (
            <>
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
                {Array.from({ length: 4 }, (_, index) => (
                  <div key={index} className="h-32 animate-pulse rounded-md bg-surface-container" />
                ))}
              </div>
              <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                {Array.from({ length: 4 }, (_, index) => (
                  <div key={index} className="h-72 animate-pulse rounded-md bg-surface-container" />
                ))}
              </div>
            </>
          ) : load === "error" ? (
            <div className="flex flex-col items-center gap-3 rounded-md border border-outline-variant py-12">
              <Icon name="error_outline" className="h-7 w-7 text-error" />
              <h2 className="font-headline text-headline-sm">Could not load platform statistics</h2>
              <Button variant="outline" onClick={() => setRetry((value) => value + 1)}>
                Retry
              </Button>
            </div>
          ) : stats ? (
            <>
              <section aria-label="Platform totals" className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
                <KpiCard
                  label={t("admin.totalUsers")}
                  value={String(stats.users.total)}
                  hint={`${stats.users.buyers} buyers · ${stats.users.admins} admins`}
                  icon="group"
                />
                <KpiCard
                  label={t("admin.totalOperators")}
                  value={String(stats.users.operators)}
                  hint={
                    stats.users.pendingOperators > 0
                      ? `${stats.users.pendingOperators} waiting for verification`
                      : "All operators verified"
                  }
                  icon="agriculture"
                />
                <KpiCard
                  label={t("admin.totalBatches")}
                  value={String(stats.batches.total)}
                  hint={`${stats.batches.open} open for pre-order`}
                  icon="inventory_2"
                />
                <KpiCard
                  label={t("admin.totalRevenue")}
                  value={stats.revenue.available ? formatBdt(stats.revenue.netCollectedBdt) : "Unavailable"}
                  hint="Net collected from valid payments"
                  icon="payments"
                  accent
                />
              </section>

              {!stats.revenue.available ? (
                <div className="rounded-md border border-tertiary/40 bg-tertiary-container/60 p-4 font-body text-body-sm text-on-tertiary-container">
                  Revenue is unavailable due to unresolved canonical payment reconciliation. No totals are fabricated.
                </div>
              ) : null}

              <section aria-label="Revenue breakdowns" className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                <AnalyticsCard
                  title={t("admin.revenueByCropCategory")}
                  subtitle="Succeeded payments grouped by crop category"
                  footer="Excludes pending, failed, refunded and duplicate captures."
                >
                  {revenueView((value) => (
                    <BarChart
                      ariaLabel="Revenue by crop category"
                      rows={value.revenueByCategory.map((row) => ({
                        label: row.label,
                        value: row.amountBdt,
                        valueLabel: formatBdt(row.amountBdt),
                      }))}
                    />
                  ))}
                </AnalyticsCard>

                <AnalyticsCard
                  title={t("admin.topFarmerGroups")}
                  subtitle="By revenue, highest first"
                  footer="Top 5 farms by collected revenue."
                >
                  {revenueView((value) => <RankedRevenueList items={value.topFarmerGroups} />)}
                </AnalyticsCard>
              </section>

              <section aria-label="Revenue and orders" className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                <AnalyticsCard
                  title={t("admin.monthlyRevenue")}
                  subtitle={`Group by month over valid payments, last ${REPORT_MONTHS} months`}
                  footer="Only the reporting window is charted."
                >
                  {revenueView((value) => (
                    <BarChart
                      ariaLabel="Monthly revenue"
                      toneClassName="bg-tertiary"
                      rows={value.monthlyRevenue.map((row) => ({
                        label: monthLabel(row.month),
                        value: row.amountBdt,
                        valueLabel: formatBdt(row.amountBdt),
                      }))}
                    />
                  ))}
                </AnalyticsCard>

                <AnalyticsCard title={t("admin.ordersByStatus")} subtitle={`${stats.orders.total} ${t("admin.ordersInTotal")}`}>
                  <StatusBreakdown
                    ariaLabel="Orders by status"
                    segments={ORDER_STATUS_SEGMENTS}
                    counts={{
                      pending: stats.orders.pending,
                      confirmed: stats.orders.confirmed,
                      dispatched: stats.orders.dispatched,
                      delivered: stats.orders.delivered,
                      failed: stats.orders.failed,
                      cancelled: stats.orders.cancelled,
                    }}
                  />
                </AnalyticsCard>
              </section>

              <section aria-label="Activity over time" className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                <AnalyticsCard
                  title={t("admin.ordersOverTime")}
                  subtitle={`Orders created per month, last ${REPORT_MONTHS} months`}
                >
                  <BarChart
                    ariaLabel="Orders created per month"
                    toneClassName="bg-secondary"
                    formatAxis={compactCount}
                    rows={stats.ordersOverTime.map((row) => ({
                      label: monthLabel(row.month),
                      value: row.count,
                      valueLabel: `${row.count} ${row.count === 1 ? "order" : "orders"}`,
                    }))}
                  />
                </AnalyticsCard>

                <AnalyticsCard title={t("admin.batchesByStatus")} subtitle={`${stats.batches.total} ${t("admin.batchesInTotal")}`}>
                  <StatusBreakdown
                    ariaLabel="Batches by status"
                    segments={BATCH_STATUS_SEGMENTS}
                    counts={{
                      open: stats.batches.open,
                      dispatched: stats.batches.dispatched,
                      delivered: stats.batches.delivered,
                      cancelled: stats.batches.cancelled,
                    }}
                  />
                </AnalyticsCard>
              </section>
            </>
          ) : null}
        </main>
      </AdminDashboardShell>
    </AdminDashboardGuard>
  );
}
