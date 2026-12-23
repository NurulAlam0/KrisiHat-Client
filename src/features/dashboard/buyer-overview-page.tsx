"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { Icon, type IconName } from "@/components/ui/icons";
import { protectedApiRequest } from "@/lib/api-client";
import { cn } from "@/lib/cn";
import { formatBdt, formatHarvestDate } from "@/features/batches/batch-display";
import { BatchImage } from "@/features/batches/batch-image";
import {
  BUYER_ORDER_SUMMARY_LIMIT,
  BUYER_ORDERS_UPDATED_EVENT,
  getBuyerOrderSummary,
  parseBuyerOrderListResponse,
  type BuyerOrder,
  type BuyerOrderListResponse,
} from "@/features/orders/order-contract";

type OverviewState =
  | { readonly status: "loading" }
  | { readonly status: "error" }
  | {
      readonly status: "success";
      readonly response: BuyerOrderListResponse;
      readonly asOf: number;
    };

function isAbortError(error: unknown): boolean {
  return error instanceof DOMException && error.name === "AbortError";
}

function formatOrderDate(value: string): string {
  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date(value));
}

function formatKg(value: number): string {
  return `${new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(value)} kg`;
}

function OrderStatusBadge({ status }: { status: BuyerOrder["status"] }) {
  const styles: Record<BuyerOrder["status"], string> = {
    pending: "bg-tertiary-container text-on-tertiary-container",
    confirmed: "bg-primary-container text-on-primary-container",
    dispatched: "bg-secondary-container text-on-secondary-container",
    delivered: "bg-secondary-container text-on-secondary-container",
    cancelled: "bg-surface-container-high text-on-surface-variant",
    failed: "bg-red-100 text-error",
  };
  const labels: Record<BuyerOrder["status"], string> = {
    pending: "Pending",
    confirmed: "Confirmed",
    dispatched: "Dispatched",
    delivered: "Delivered",
    cancelled: "Cancelled",
    failed: "Failed",
  };
  return (
    <Badge variant="neutral" className={styles[status]}>
      {labels[status]}
    </Badge>
  );
}

function MetricCard({
  label,
  value,
  note,
  icon,
  accent,
}: {
  label: string;
  value: string;
  note: string;
  icon: IconName;
  accent: "green" | "earth" | "muted";
}) {
  const iconStyle =
    accent === "green"
      ? "bg-secondary-container text-on-secondary-container"
      : accent === "earth"
        ? "bg-tertiary-container text-on-tertiary-container"
        : "bg-surface-container text-on-surface-variant";
  return (
    <article className="flex h-full flex-col gap-3 rounded-md border border-outline-variant bg-surface-container-lowest p-5">
      <div className="flex items-center justify-between gap-3">
        <span className="font-label text-label-md text-on-surface-variant">{label}</span>
        <span className={cn("flex h-9 w-9 items-center justify-center rounded", iconStyle)}>
          <Icon name={icon} className="h-5 w-5" />
        </span>
      </div>
      <p className="font-headline text-headline-lg tabular-nums text-on-surface">{value}</p>
      <p className="font-body text-body-sm text-on-surface-variant">{note}</p>
    </article>
  );
}

function DashboardLoading() {
  return (
    <div
      role="status"
      aria-label="Loading dashboard data"
      className="mx-auto flex w-full max-w-[1160px] flex-col gap-8 px-page-margin py-6 lg:px-10 lg:py-8"
    >
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4 xl:gap-5">
        {Array.from({ length: 4 }, (_, index) => (
          <div
            key={index}
            className="h-36 animate-pulse rounded-md border border-outline-variant bg-surface-container motion-reduce:animate-none"
          />
        ))}
      </div>
      <div className="grid gap-3 md:grid-cols-3 md:gap-5">
        {Array.from({ length: 3 }, (_, index) => (
          <div
            key={index}
            className="h-24 animate-pulse rounded-md bg-surface-container motion-reduce:animate-none"
          />
        ))}
      </div>
      <div className="flex flex-col gap-3">
        {Array.from({ length: 4 }, (_, index) => (
          <div
            key={index}
            className="h-14 animate-pulse rounded bg-surface-container motion-reduce:animate-none"
          />
        ))}
      </div>
      <span className="sr-only">Loading buyer order data…</span>
    </div>
  );
}

function DashboardError({ onRetry }: { onRetry: () => void }) {
  return (
    <section className="mx-auto flex min-h-[50vh] max-w-[1160px] flex-col items-center justify-center gap-4 px-page-margin py-12 text-center lg:px-10">
      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-tertiary-container text-error">
        <Icon name="error_outline" className="h-6 w-6" />
      </span>
      <h2 className="font-headline text-headline-sm text-on-surface">
        Unable to load dashboard data
      </h2>
      <p className="max-w-sm font-body text-body-sm text-on-surface-variant">
        We could not fetch your recent orders right now. Please check your connection and try again.
      </p>
      <Button variant="outline" onClick={onRetry}>
        <Icon name="refresh" className="h-[18px] w-[18px]" />
        Retry
      </Button>
    </section>
  );
}

function OrderEmptyState() {
  return (
    <div className="flex flex-col items-center gap-4 px-5 py-10 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-secondary-container text-on-secondary-container">
        <Icon name="shopping_bag" className="h-6 w-6" />
      </span>
      <h3 className="font-headline text-headline-sm text-on-surface">
        You haven&apos;t placed any pre-orders yet
      </h3>
      <p className="max-w-sm font-body text-body-sm text-on-surface-variant">
        Explore seasonal harvests from verified farming operators across Bangladesh and reserve your first batch.
      </p>
      <ButtonLink href="/batches">Explore Harvests</ButtonLink>
    </div>
  );
}

function OrderRows({ orders }: { orders: readonly BuyerOrder[] }) {
  return (
    <>
      <div className="hidden overflow-x-auto xl:block">
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className="border-b border-outline-variant bg-surface-container-low font-label text-label-sm uppercase text-on-surface-variant">
              <th className="px-6 py-3.5">Crop</th>
              <th className="px-4 py-3.5">Order ID</th>
              <th className="px-4 py-3.5">Farming Operator</th>
              <th className="px-4 py-3.5">Quantity</th>
              <th className="px-4 py-3.5">Total (BDT)</th>
              <th className="px-4 py-3.5">Order Date</th>
              <th className="px-4 py-3.5">Status</th>
              <th className="px-6 py-3.5 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-outline-variant font-body text-body-sm">
            {orders.map((order) => (
              <tr key={order._id} className="hover:bg-surface-container-low/50">
                <td className="px-6 py-4">
                  <div className="flex items-center gap-3">
                    <BatchImage
                      src={order.image}
                      alt={order.cropName}
                      className="h-11 w-11 shrink-0 rounded border border-outline-variant object-cover"
                    />
                    <span className="font-title text-title-md text-on-surface">
                      {order.cropName}
                    </span>
                  </div>
                </td>
                <td className="px-4 py-4 font-mono text-mono-sm tabular-nums text-on-surface-variant">
                  {order.orderRef ?? "Reference unavailable"}
                </td>
                <td className="px-4 py-4 text-on-surface-variant">{order.farmName}</td>
                <td className="px-4 py-4 tabular-nums">{formatKg(order.quantityKg)}</td>
                <td className="px-4 py-4 font-bold tabular-nums">{formatBdt(order.totalAmount)}</td>
                <td className="px-4 py-4 tabular-nums text-on-surface-variant">
                  {formatOrderDate(order.createdAt)}
                </td>
                <td className="px-4 py-4">
                  <OrderStatusBadge status={order.status} />
                </td>
                <td className="px-6 py-4 text-right">
                  <Link
                    href={`/batches/${encodeURIComponent(order.batchId)}`}
                    className="font-label text-label-md text-primary hover:underline"
                  >
                    View Harvest
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex flex-col gap-3 p-4 xl:hidden">
        {orders.map((order) => (
          <article
            key={order._id}
            className="flex flex-col gap-3 rounded-md border border-outline-variant bg-surface-container-lowest p-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex min-w-0 items-center gap-3">
                <BatchImage
                  src={order.image}
                  alt={order.cropName}
                  className="h-11 w-11 shrink-0 rounded border border-outline-variant object-cover"
                />
                <div className="min-w-0">
                  <h3 className="truncate font-title text-title-md text-on-surface">
                    {order.cropName}
                  </h3>
                  <p className="truncate font-mono text-mono-sm text-on-surface-variant">
                    {order.orderRef ?? "Reference unavailable"}
                  </p>
                </div>
              </div>
              <OrderStatusBadge status={order.status} />
            </div>
            <div className="flex items-center justify-between gap-3 border-t border-outline-variant pt-2 font-body text-body-sm">
              <span className="text-on-surface-variant">
                {formatKg(order.quantityKg)} · {formatOrderDate(order.createdAt)}
              </span>
              <span className="font-bold tabular-nums text-on-surface">
                {formatBdt(order.totalAmount)}
              </span>
            </div>
            <Link
              href={`/batches/${encodeURIComponent(order.batchId)}`}
              className="rounded border border-primary py-2 text-center font-label text-label-md text-primary"
            >
              View Harvest
            </Link>
          </article>
        ))}
      </div>
    </>
  );
}

function UpcomingHarvests({
  orders,
  complete,
  asOf,
}: {
  orders: readonly BuyerOrder[];
  complete: boolean;
  asOf: number;
}) {
  const unique = new Map<string, BuyerOrder>();
  for (const order of orders) {
    if (
      order.status !== "cancelled" &&
      order.status !== "failed" &&
      Date.parse(order.harvestDate) > asOf &&
      !unique.has(order.batchId)
    ) {
      unique.set(order.batchId, order);
    }
  }
  const upcoming = [...unique.values()]
    .sort((left, right) => Date.parse(left.harvestDate) - Date.parse(right.harvestDate))
    .slice(0, 3);

  return (
    <section className="flex flex-col gap-5 pb-4">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h2 className="font-headline text-headline-sm text-on-surface">Upcoming Harvests</h2>
          <p className="font-body text-body-sm text-on-surface-variant">
            {complete
              ? "Harvest dates from your current orders."
              : "Harvest dates found among your most recent 100 orders."}
          </p>
        </div>
        <Link
          href="/batches"
          className="shrink-0 font-label text-label-md text-primary hover:text-secondary"
        >
          Explore All Harvests →
        </Link>
      </div>
      {upcoming.length === 0 ? (
        <article className="flex flex-col items-center gap-3 rounded-md border border-outline-variant bg-surface-container-lowest p-6 text-center">
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-surface-container text-on-surface-variant">
            <Icon name="eco" className="h-6 w-6" />
          </span>
          <h3 className="font-headline text-headline-sm text-on-surface">
            No upcoming harvests right now
          </h3>
          <p className="max-w-sm font-body text-body-sm text-on-surface-variant">
            New seasonal batches are added regularly as farming operators schedule their next harvest windows.
          </p>
        </article>
      ) : (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          {upcoming.map((order) => (
            <article
              key={order.batchId}
              className="flex h-full flex-col overflow-hidden rounded-md border border-outline-variant bg-surface-container-lowest"
            >
              <BatchImage
                src={order.image}
                alt={order.cropName}
                className="block aspect-[4/3] w-full object-cover"
              />
              <div className="flex flex-1 flex-col gap-2 p-5">
                <span className="font-label text-label-sm uppercase text-primary">
                  {order.farmName}
                </span>
                <h3 className="font-headline text-headline-sm text-on-surface">
                  {order.batchTitle}
                </h3>
                <p className="font-body text-body-sm text-on-surface-variant">
                  Expected harvest: {formatHarvestDate(order.harvestDate)}
                </p>
              </div>
              <footer className="flex items-center justify-between gap-3 px-5 pb-5">
                <span className="font-title text-title-lg tabular-nums text-primary">
                  {formatBdt(order.pricePerKg)}
                  <span className="font-body text-body-sm text-on-surface-variant"> / kg</span>
                </span>
                <ButtonLink
                  href={`/batches/${encodeURIComponent(order.batchId)}`}
                  variant="outline"
                  size="sm"
                >
                  View Harvest
                </ButtonLink>
              </footer>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

export function BuyerOverviewPage() {
  const [refreshKey, setRefreshKey] = useState(0);
  const [requestKey, setRequestKey] = useState(0);
  const identity = `${refreshKey}:${requestKey}`;
  const [result, setResult] = useState<{
    readonly identity: string;
    readonly state: Exclude<OverviewState, { readonly status: "loading" }>;
  } | null>(null);
  const state: OverviewState =
    result?.identity === identity ? result.state : { status: "loading" };

  useEffect(() => {
    const refresh = () => setRefreshKey((value) => value + 1);
    window.addEventListener(BUYER_ORDERS_UPDATED_EVENT, refresh);
    return () => window.removeEventListener(BUYER_ORDERS_UPDATED_EVENT, refresh);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    async function loadOrders() {
      try {
        const payload = await protectedApiRequest<unknown>(
          `orders/my?page=1&limit=${BUYER_ORDER_SUMMARY_LIMIT}&sort=created-desc`,
          { signal: controller.signal },
        );
        if (!active) return;
        const response = parseBuyerOrderListResponse(payload);
        setResult({
          identity,
          state: { status: "success", response, asOf: Date.now() },
        });
      } catch (error) {
        if (!active || isAbortError(error)) return;
        setResult({ identity, state: { status: "error" } });
      }
    }

    void loadOrders();
    return () => {
      active = false;
      controller.abort();
    };
  }, [identity, refreshKey, requestKey]);

  const retry = useCallback(() => setRequestKey((value) => value + 1), []);

  if (state.status === "loading") return <DashboardLoading />;
  if (state.status === "error") return <DashboardError onRetry={retry} />;

  const { response } = state;
  const orders = response.items;
  const stats = getBuyerOrderSummary(response);

  return (
    <div className="mx-auto flex w-full max-w-[1160px] flex-col gap-8 px-page-margin py-6 lg:px-10 lg:py-8">
      <section
        aria-label="Order Summary Metrics"
        className="grid grid-cols-2 items-stretch gap-3 xl:grid-cols-4 xl:gap-5"
      >
        <MetricCard
          label="Total Orders"
          value={String(stats.totalOrders)}
          note="All harvest pre-orders placed"
          icon="shopping_bag"
          accent="green"
        />
        <MetricCard
          label="Active Orders"
          value={stats.activeOrders === null ? "—" : String(stats.activeOrders)}
          note={
            stats.activeOrders === null
              ? "Requires a buyer-order summary endpoint"
              : "Confirmed and dispatched orders"
          }
          icon="schedule"
          accent="earth"
        />
        <MetricCard
          label="Total Kg Purchased"
          value={stats.purchasedKg === null ? "—" : formatKg(stats.purchasedKg)}
          note={
            stats.purchasedKg === null
              ? "Requires a buyer-order summary endpoint"
              : "From paid orders only"
          }
          icon="check_circle"
          accent="green"
        />
        <MetricCard
          label="Total Spent (BDT)"
          value="—"
          note="Payment reporting is unavailable until payment processing is implemented"
          icon="payments"
          accent="muted"
        />
      </section>

      <section aria-label="Quick Actions" className="grid grid-cols-1 gap-3 md:grid-cols-3 md:gap-5">
        <Link
          href="/batches"
          className="flex items-center justify-between gap-4 rounded-md border border-outline-variant bg-surface-container-lowest p-4 transition-colors duration-state-change hover:border-primary md:p-5"
        >
          <div className="flex items-center gap-3.5">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded bg-primary text-on-primary">
              <Icon name="eco" className="h-5 w-5" />
            </span>
            <span>
              <span className="block font-title text-title-md text-on-surface">Browse Harvests</span>
              <span className="block font-body text-body-sm text-on-surface-variant">
                Explore seasonal crops
              </span>
            </span>
          </div>
          <Icon name="arrow_forward" className="h-5 w-5 text-primary" />
        </Link>
        <Link
          href="/dashboard/user/orders"
          className="flex items-center justify-between gap-4 rounded-md border border-outline-variant bg-surface-container-lowest p-4 transition-colors duration-state-change hover:border-primary md:p-5"
        >
          <div className="flex items-center gap-3.5">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded bg-secondary-container text-on-secondary-container">
              <Icon name="shopping_bag" className="h-5 w-5" />
            </span>
            <span>
              <span className="block font-title text-title-md text-on-surface">View My Orders</span>
              <span className="block font-body text-body-sm text-on-surface-variant">
                Track active pre-orders
              </span>
            </span>
          </div>
          <Icon name="arrow_forward" className="h-5 w-5 text-primary" />
        </Link>
        <div
          aria-disabled="true"
          title="Payment history is unavailable until payment processing is implemented"
          className="flex cursor-not-allowed items-center justify-between gap-4 rounded-md border border-outline-variant bg-surface-container-lowest p-4 opacity-70 md:p-5"
        >
          <div className="flex items-center gap-3.5">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded bg-tertiary-container text-on-tertiary-container">
              <Icon name="receipt_long" className="h-5 w-5" />
            </span>
            <span>
              <span className="block font-title text-title-md text-on-surface">Payment History</span>
              <span className="block font-body text-body-sm text-on-surface-variant">
                Not available yet
              </span>
            </span>
          </div>
          <Icon name="arrow_forward" className="h-5 w-5 text-primary" />
        </div>
      </section>

      <section
        id="overview-orders"
        className="overflow-hidden rounded-md border border-outline-variant bg-surface-container-lowest"
      >
        <div className="flex items-center justify-between gap-4 border-b border-outline-variant px-5 py-5 md:px-6">
          <div>
            <h2 className="font-headline text-headline-sm text-on-surface">Recent Orders</h2>
            <p className="font-body text-body-sm text-on-surface-variant">
              Your latest harvest pre-orders and fulfilment status.
            </p>
          </div>
          <Link
            href="/dashboard/user/orders"
            className="shrink-0 font-label text-label-md text-primary hover:text-secondary"
          >
            View All Orders →
          </Link>
        </div>
        {orders.length === 0 ? (
          <OrderEmptyState />
        ) : (
          <OrderRows orders={orders.slice(0, 9)} />
        )}
      </section>

      <UpcomingHarvests
        orders={orders}
        complete={stats.complete}
        asOf={state.asOf}
      />
    </div>
  );
}
