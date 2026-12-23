"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { Icon } from "@/components/ui/icons";
import { protectedApiRequest } from "@/lib/api-client";
import { cn } from "@/lib/cn";
import { formatBdt, formatHarvestDate } from "@/features/batches/batch-display";
import { BatchImage } from "@/features/batches/batch-image";
import { useDialogFocus } from "@/features/batches/use-dialog-focus";
import {
  BUYER_ORDER_PAGE_SIZE,
  BUYER_ORDER_STATUSES,
  BUYER_ORDER_SUMMARY_LIMIT,
  BUYER_ORDER_SORTS,
  BUYER_ORDERS_UPDATED_EVENT,
  BUYER_PAYMENT_STATUSES,
  buildBuyerOrderQuery,
  getBuyerOrderSummary,
  parseBuyerOrderDetailsResponse,
  parseBuyerOrderListResponse,
  type BuyerOrder,
  type BuyerOrderListResponse,
  type BuyerOrderSort,
  type BuyerOrderStatus,
  type BuyerPaymentStatus,
} from "@/features/orders/order-contract";

type LoadState<T> =
  | { readonly status: "loading" }
  | { readonly status: "error" }
  | { readonly status: "success"; readonly data: T };

type DatePreset = "all" | "30d" | "90d" | "custom";
type StatusFilter = BuyerOrderStatus | "";

const ORDER_STATUS_LABELS: Record<BuyerOrderStatus, string> = {
  pending: "Pending",
  confirmed: "Confirmed",
  dispatched: "Dispatched",
  delivered: "Delivered",
  cancelled: "Cancelled",
  failed: "Failed",
};

const PAYMENT_STATUS_LABELS: Record<BuyerPaymentStatus, string> = {
  unpaid: "Unpaid",
  paid: "Paid",
  refund_pending: "Refund Pending",
};

function isAbortError(error: unknown): boolean {
  return error instanceof DOMException && error.name === "AbortError";
}

function isOrderStatus(value: string | null): value is BuyerOrderStatus {
  return value !== null && BUYER_ORDER_STATUSES.some((status) => status === value);
}

function isPaymentStatus(value: string | null): value is BuyerPaymentStatus {
  return value !== null && BUYER_PAYMENT_STATUSES.some((status) => status === value);
}

function isOrderSort(value: string | null): value is BuyerOrderSort {
  return value !== null && BUYER_ORDER_SORTS.some((sort) => sort === value);
}

function dateForDaysAgo(daysAgo: number): string {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() - daysAgo);
  return date.toISOString().slice(0, 10);
}

function datePresetForRange(
  from: string | undefined,
  to: string | undefined,
): DatePreset {
  if (!from && !to) return "all";
  const today = new Date().toISOString().slice(0, 10);
  if (to !== today) return "custom";
  if (from === dateForDaysAgo(29)) return "30d";
  if (from === dateForDaysAgo(89)) return "90d";
  return "custom";
}

function formatOrderDate(value: string): string {
  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date(value));
}

function formatQuantity(value: number): string {
  return `${new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(value)} kg`;
}

function OrderStatusBadge({ status }: { status: BuyerOrderStatus }) {
  const styles: Record<BuyerOrderStatus, string> = {
    pending: "bg-tertiary-container text-on-tertiary-container",
    confirmed: "bg-primary-container text-on-primary-container",
    dispatched: "bg-secondary-container text-on-secondary-container",
    delivered: "bg-secondary-container text-on-secondary-container",
    cancelled: "bg-surface-container-high text-on-surface-variant",
    failed: "bg-red-100 text-error",
  };
  return (
    <Badge variant="neutral" className={styles[status]}>
      {ORDER_STATUS_LABELS[status]}
    </Badge>
  );
}

function PaymentStatusBadge({ status }: { status: BuyerPaymentStatus }) {
  const variant = status === "paid" ? "success" : "tertiary";
  return <Badge variant={variant}>{PAYMENT_STATUS_LABELS[status]}</Badge>;
}

function SummaryCard({
  label,
  value,
  icon,
  accent,
  note,
}: {
  label: string;
  value: string;
  icon: "shopping_bag" | "schedule" | "check_circle";
  accent: "green" | "earth";
  note?: string;
}) {
  return (
    <article className="flex items-center justify-between rounded-md border border-outline-variant bg-surface-container-lowest p-5">
      <div>
        <span className="font-label text-label-md text-on-surface-variant">{label}</span>
        <p className="font-headline text-headline-lg tabular-nums text-on-surface">{value}</p>
        {note ? <p className="font-body text-body-sm text-on-surface-variant">{note}</p> : null}
      </div>
      <span
        className={cn(
          "flex h-10 w-10 items-center justify-center rounded",
          accent === "green"
            ? "bg-secondary-container text-on-secondary-container"
            : "bg-tertiary-container text-on-tertiary-container",
        )}
      >
        <Icon name={icon} className="h-5 w-5" />
      </span>
    </article>
  );
}

function LoadingRows() {
  return (
    <div role="status" aria-label="Loading orders" className="flex flex-col gap-3 p-5">
      {Array.from({ length: 4 }, (_, index) => (
        <div
          key={index}
          className="h-12 animate-pulse rounded bg-surface-container motion-reduce:animate-none"
        />
      ))}
      <span className="sr-only">Loading buyer orders…</span>
    </div>
  );
}

function OrdersError({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="flex flex-col items-center gap-3.5 px-5 py-10 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-tertiary-container text-error">
        <Icon name="error_outline" className="h-6 w-6" />
      </span>
      <h2 className="font-headline text-headline-sm text-on-surface">
        Could not load your orders
      </h2>
      <p className="max-w-xs font-body text-body-sm text-on-surface-variant">
        Something went wrong while fetching your order history. Please try again.
      </p>
      <Button variant="outline" onClick={onRetry}>
        <Icon name="refresh" className="h-[18px] w-[18px]" />
        Retry
      </Button>
    </div>
  );
}

function OrdersEmpty({
  filtered,
  onClear,
}: {
  filtered: boolean;
  onClear: () => void;
}) {
  return (
    <div className="flex flex-col items-center gap-3.5 px-5 py-10 text-center">
      <span
        className={cn(
          "flex h-12 w-12 items-center justify-center rounded-full",
          filtered
            ? "bg-surface-container text-on-surface-variant"
            : "bg-secondary-container text-on-secondary-container",
        )}
      >
        <Icon name={filtered ? "search_off" : "shopping_bag"} className="h-6 w-6" />
      </span>
      <h2 className="font-headline text-headline-sm text-on-surface">
        {filtered ? "No matching orders found" : "You have no orders yet"}
      </h2>
      <p className="max-w-xs font-body text-body-sm text-on-surface-variant">
        {filtered
          ? "Try adjusting your search query, status filter, or date range."
          : "Browse upcoming seasonal harvests from verified local farm groups and place your first pre-order."}
      </p>
      {filtered ? (
        <Button variant="outline" onClick={onClear}>
          Clear Filters
        </Button>
      ) : (
        <ButtonLink href="/batches">Explore Harvests</ButtonLink>
      )}
    </div>
  );
}

function OrdersTable({
  orders,
  onOpenDetails,
}: {
  orders: readonly BuyerOrder[];
  onOpenDetails: (id: string) => void;
}) {
  return (
    <>
      <div className="hidden overflow-x-auto xl:block">
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className="border-b border-outline-variant bg-surface-container-low font-label text-label-sm uppercase text-on-surface-variant">
              <th className="px-5 py-3.5">Order</th>
              <th className="px-4 py-3.5">Harvest</th>
              <th className="px-4 py-3.5">Farm</th>
              <th className="px-4 py-3.5">Quantity</th>
              <th className="px-4 py-3.5">Total</th>
              <th className="px-4 py-3.5">Payment</th>
              <th className="px-4 py-3.5">Order Status</th>
              <th className="px-5 py-3.5 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-outline-variant font-body text-body-sm">
            {orders.map((order) => (
              <tr key={order._id} className="hover:bg-surface-container-low/50">
                <td className="px-5 py-3.5">
                  <span className="block font-mono text-mono-sm tabular-nums text-on-surface">
                    {order.orderRef ?? "Reference unavailable"}
                  </span>
                  <span className="text-on-surface-variant">{formatOrderDate(order.createdAt)}</span>
                </td>
                <td className="px-4 py-3.5">
                  <div className="flex items-center gap-2.5">
                    <BatchImage
                      src={order.image}
                      alt={order.cropName}
                      className="h-10 w-10 shrink-0 rounded border border-outline-variant object-cover"
                    />
                    <span className="font-title text-title-md text-on-surface">
                      {order.batchTitle}
                    </span>
                  </div>
                </td>
                <td className="px-4 py-3.5 text-on-surface-variant">{order.farmName}</td>
                <td className="px-4 py-3.5 tabular-nums">{formatQuantity(order.quantityKg)}</td>
                <td className="px-4 py-3.5 font-bold tabular-nums">{formatBdt(order.totalAmount)}</td>
                <td className="px-4 py-3.5">
                  <PaymentStatusBadge status={order.paymentStatus} />
                </td>
                <td className="px-4 py-3.5">
                  <OrderStatusBadge status={order.status} />
                </td>
                <td className="px-5 py-3.5 text-right">
                  <button
                    type="button"
                    onClick={() => onOpenDetails(order._id)}
                    className="font-label text-label-md text-primary hover:underline"
                  >
                    View Details
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex flex-col gap-4 p-4 xl:hidden">
        {orders.map((order) => (
          <article
            key={order._id}
            className="flex flex-col gap-3 rounded-md border border-outline-variant bg-surface-container-lowest p-4"
          >
            <div className="flex items-center gap-3">
              <BatchImage
                src={order.image}
                alt={order.cropName}
                className="h-12 w-12 shrink-0 rounded border border-outline-variant object-cover"
              />
              <div className="min-w-0 flex-1">
                <h2 className="truncate font-title text-title-md text-on-surface">
                  {order.batchTitle}
                </h2>
                <p className="truncate font-mono text-mono-sm tabular-nums text-on-surface-variant">
                  {order.orderRef ?? "Reference unavailable"} · {formatOrderDate(order.createdAt)}
                </p>
              </div>
            </div>
            <div className="flex items-center justify-between gap-3 border-t border-outline-variant pt-2 font-body text-body-sm">
              <span className="text-on-surface-variant">
                Qty: <strong className="text-on-surface">{formatQuantity(order.quantityKg)}</strong>
              </span>
              <span className="font-title text-title-md tabular-nums text-primary">
                {formatBdt(order.totalAmount)}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <PaymentStatusBadge status={order.paymentStatus} />
                <OrderStatusBadge status={order.status} />
              </div>
              <button
                type="button"
                onClick={() => onOpenDetails(order._id)}
                className="shrink-0 font-label text-label-md text-primary underline"
              >
                View Details
              </button>
            </div>
          </article>
        ))}
      </div>
    </>
  );
}

function Pagination({
  page,
  totalPages,
  total,
  pageSize,
  onPageChange,
}: {
  page: number;
  totalPages: number;
  total: number;
  pageSize: number;
  onPageChange: (page: number) => void;
}) {
  const start = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const end = Math.min(page * pageSize, total);
  const visiblePages =
    totalPages <= 5
      ? Array.from({ length: totalPages }, (_, index) => index + 1)
      : [...new Set([1, page - 1, page, page + 1, totalPages].filter((value) => value > 0 && value <= totalPages))];

  if (totalPages <= 1) {
    return (
      <div className="border-t border-outline-variant px-5 py-4 font-body text-body-sm text-on-surface-variant">
        Showing {start}–{end} of {total} orders
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-4 border-t border-outline-variant px-5 py-4">
      <span className="font-body text-body-sm tabular-nums text-on-surface-variant">
        Showing {start}–{end} of {total} orders
      </span>
      <nav aria-label="Order pages" className="flex items-center gap-1.5">
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
          className="rounded border border-outline-variant px-3 py-1.5 font-label text-label-md text-on-surface disabled:cursor-not-allowed disabled:opacity-50"
        >
          Previous
        </button>
        {visiblePages.map((number, index) => {
          const previousPage = index > 0 ? visiblePages[index - 1] : undefined;
          return (
          <span key={number} className="contents">
            {previousPage !== undefined && number - previousPage > 1 ? (
              <span aria-hidden="true" className="px-1 text-on-surface-variant">
                …
              </span>
            ) : null}
            <button
              type="button"
              aria-current={page === number ? "page" : undefined}
              onClick={() => onPageChange(number)}
              className={cn(
                "h-9 w-9 rounded font-label text-label-md tabular-nums",
                page === number
                  ? "bg-primary text-on-primary"
                  : "border border-outline-variant text-on-surface hover:border-primary",
              )}
            >
              {number}
            </button>
          </span>
          );
        })}
        <button
          type="button"
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
          className="rounded border border-outline-variant px-3 py-1.5 font-label text-label-md text-on-surface disabled:cursor-not-allowed disabled:opacity-50"
        >
          Next
        </button>
      </nav>
    </div>
  );
}

function OrderDetailsDialog({
  orderId,
  onClose,
}: {
  orderId: string;
  onClose: () => void;
}) {
  const [requestKey, setRequestKey] = useState(0);
  const [result, setResult] = useState<{
    readonly requestKey: number;
    readonly state: Exclude<
      LoadState<ReturnType<typeof parseBuyerOrderDetailsResponse>>,
      { readonly status: "loading" }
    >;
  } | null>(null);
  const state: LoadState<ReturnType<typeof parseBuyerOrderDetailsResponse>> =
    result?.requestKey === requestKey ? result.state : { status: "loading" };
  const closeDialog = useCallback(() => onClose(), [onClose]);
  const dialogRef = useDialogFocus<HTMLDivElement>(true, closeDialog);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    async function loadDetails() {
      try {
        const payload = await protectedApiRequest<unknown>(
          `orders/${encodeURIComponent(orderId)}`,
          { signal: controller.signal },
        );
        if (!active) return;
        setResult({
          requestKey,
          state: { status: "success", data: parseBuyerOrderDetailsResponse(payload) },
        });
      } catch (error) {
        if (!active || isAbortError(error)) return;
        setResult({ requestKey, state: { status: "error" } });
      }
    }

    void loadDetails();
    return () => {
      active = false;
      controller.abort();
    };
  }, [orderId, requestKey]);

  const order = state.status === "success" ? state.data.order : null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-end bg-on-surface/40 md:items-stretch"
      onClick={(event) => {
        if (event.target === event.currentTarget) closeDialog();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="order-details-title"
        className="max-h-[90vh] w-full overflow-y-auto rounded-t-xl border-t border-outline-variant bg-surface-container-lowest p-5 md:h-full md:max-h-full md:max-w-lg md:rounded-none md:rounded-l-md md:border-l md:border-t-0 md:p-8"
      >
        <div className="mb-5 flex items-start justify-between gap-4 border-b border-outline-variant pb-4">
          <div className="min-w-0">
            <span className="font-mono text-mono-sm tabular-nums text-on-surface-variant">
              {order?.orderRef ?? "Order reference unavailable"}
              {order ? ` · Placed ${formatOrderDate(order.createdAt)}` : ""}
            </span>
            <h2
              id="order-details-title"
              className="font-headline text-headline-sm text-on-surface md:text-headline-md"
            >
              Order Details
            </h2>
          </div>
          <button
            type="button"
            aria-label="Close order details"
            onClick={closeDialog}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded border border-outline-variant"
          >
            <Icon name="close" className="h-5 w-5" />
          </button>
        </div>

        {state.status === "loading" ? (
          <div role="status" className="flex flex-col gap-3">
            <div className="h-20 animate-pulse rounded bg-surface-container motion-reduce:animate-none" />
            <div className="h-40 animate-pulse rounded bg-surface-container motion-reduce:animate-none" />
            <span className="sr-only">Loading order details…</span>
          </div>
        ) : null}
        {state.status === "error" ? (
          <div className="flex flex-col items-center gap-3 py-8 text-center">
            <h3 className="font-headline text-headline-sm text-on-surface">
              Order details are unavailable
            </h3>
            <p className="font-body text-body-sm text-on-surface-variant">
              This order may no longer be available, or its details could not be loaded.
            </p>
            <Button variant="outline" onClick={() => setRequestKey((value) => value + 1)}>
              <Icon name="refresh" className="h-[18px] w-[18px]" />
              Retry
            </Button>
          </div>
        ) : null}
        {order ? (
          <div className="flex flex-col gap-5">
            <div className="flex items-center gap-4 rounded-md border border-outline-variant bg-surface-container-low p-4">
              <BatchImage
                src={order.image}
                alt={order.cropName}
                className="h-16 w-16 shrink-0 rounded border border-outline-variant object-cover"
              />
              <div className="flex min-w-0 flex-col gap-1">
                <h3 className="font-headline text-headline-sm text-on-surface">
                  {order.batchTitle}
                </h3>
                <p className="font-body text-body-sm text-on-surface-variant">
                  {order.farmName}
                </p>
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <PaymentStatusBadge status={order.paymentStatus} />
                  <OrderStatusBadge status={order.status} />
                </div>
              </div>
            </div>

            <dl className="divide-y divide-outline-variant border-y border-outline-variant font-body text-body-sm">
              <div className="flex justify-between gap-4 py-2.5">
                <dt className="text-on-surface-variant">Ordered Quantity</dt>
                <dd className="font-bold tabular-nums">{formatQuantity(order.quantityKg)}</dd>
              </div>
              <div className="flex justify-between gap-4 py-2.5">
                <dt className="text-on-surface-variant">Price per kg</dt>
                <dd className="font-bold tabular-nums">{formatBdt(order.pricePerKg)}</dd>
              </div>
              <div className="flex justify-between gap-4 py-2.5">
                <dt className="text-on-surface-variant">Delivery Charge</dt>
                <dd className="font-bold tabular-nums">{formatBdt(order.deliveryCharge)}</dd>
              </div>
              <div className="flex justify-between gap-4 py-2.5">
                <dt className="font-title text-title-md text-on-surface">Total Amount</dt>
                <dd className="font-title text-title-lg tabular-nums text-primary">
                  {formatBdt(order.totalAmount)}
                </dd>
              </div>
              <div className="flex justify-between gap-4 py-2.5">
                <dt className="text-on-surface-variant">Expected Harvest Date</dt>
                <dd className="font-bold tabular-nums">
                  {formatHarvestDate(order.harvestDate)}
                </dd>
              </div>
              {order.deliveryDistrict ? (
                <div className="flex justify-between gap-4 py-2.5">
                  <dt className="shrink-0 text-on-surface-variant">Delivery District</dt>
                  <dd className="text-right">{order.deliveryDistrict}</dd>
                </div>
              ) : null}
              {order.deliveryAddress ? (
                <div className="flex justify-between gap-4 py-2.5">
                  <dt className="shrink-0 text-on-surface-variant">Delivery Address</dt>
                  <dd className="max-w-[65%] text-right">{order.deliveryAddress}</dd>
                </div>
              ) : null}
              {order.buyerPhone ? (
                <div className="flex justify-between gap-4 py-2.5">
                  <dt className="text-on-surface-variant">Buyer Phone</dt>
                  <dd>{order.buyerPhone}</dd>
                </div>
              ) : null}
            </dl>

            <section className="flex flex-col gap-3">
              <h3 className="font-title text-title-md text-on-surface">Order Progress</h3>
              <ol className="ml-2.5 flex flex-col gap-3 border-l-2 border-outline-variant pl-5">
                <li className="relative">
                  <span className="absolute -left-[27px] top-1 h-3 w-3 rounded-full bg-primary" />
                  <p className="font-title text-title-md text-on-surface">Order created</p>
                  <p className="font-body text-body-sm text-on-surface-variant">
                    {formatOrderDate(order.createdAt)}
                  </p>
                </li>
              </ol>
              <p className="font-body text-body-sm text-on-surface-variant">
                Detailed status-change timestamps and payment references are not provided by the B4 API.
              </p>
              {state.status === "success" && state.data.paymentCount === 0 ? (
                <p className="rounded border border-outline-variant bg-surface-container-low p-3 font-body text-body-sm text-on-surface-variant">
                  No payment attempt has been recorded for this order.
                </p>
              ) : null}
            </section>
          </div>
        ) : null}
      </div>
    </div>
  );
}

function dateRangeForPreset(preset: DatePreset): { from?: string; to?: string } {
  if (preset === "all" || preset === "custom") return {};
  return {
    from: dateForDaysAgo(preset === "30d" ? 29 : 89),
    to: new Date().toISOString().slice(0, 10),
  };
}

export function BuyerOrdersPage() {
  const pathname = usePathname() ?? "/dashboard/user/orders";
  const router = useRouter();
  const searchParams = useSearchParams();
  const currentSearch = searchParams.get("search") ?? "";
  const [searchDraftState, setSearchDraftState] = useState({
    source: currentSearch,
    value: currentSearch,
  });
  const searchDraft =
    searchDraftState.source === currentSearch ? searchDraftState.value : currentSearch;
  const [refreshKey, setRefreshKey] = useState(0);
  const [requestKey, setRequestKey] = useState(0);
  const [orderResult, setOrderResult] = useState<{
    readonly identity: string;
    readonly state: Exclude<LoadState<BuyerOrderListResponse>, { readonly status: "loading" }>;
  } | null>(null);
  const [summaryResult, setSummaryResult] = useState<{
    readonly identity: string;
    readonly state: Exclude<LoadState<BuyerOrderListResponse>, { readonly status: "loading" }>;
  } | null>(null);
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [filterSheetOpen, setFilterSheetOpen] = useState(false);
  const [pendingStatus, setPendingStatus] = useState<StatusFilter>("");
  const [pendingDatePreset, setPendingDatePreset] = useState<DatePreset>("all");
  const [pendingSort, setPendingSort] = useState<BuyerOrderSort>("created-desc");
  const closeFilterSheet = useCallback(() => setFilterSheetOpen(false), []);
  const filterDialogRef = useDialogFocus<HTMLDivElement>(filterSheetOpen, closeFilterSheet);

  const statusValue = searchParams.get("status");
  const status = isOrderStatus(statusValue) ? statusValue : undefined;
  const paymentValue = searchParams.get("paymentStatus");
  const paymentStatus = isPaymentStatus(paymentValue) ? paymentValue : undefined;
  const from = searchParams.get("from") ?? undefined;
  const to = searchParams.get("to") ?? undefined;
  const sortValue = searchParams.get("sort");
  const sort = isOrderSort(sortValue) ? sortValue : "created-desc";
  const rawPage = Number(searchParams.get("page") ?? "1");
  const page = Number.isSafeInteger(rawPage) && rawPage > 0 ? rawPage : 1;
  const datePreset = datePresetForRange(from, to);
  const query = useMemo(
    () =>
      buildBuyerOrderQuery({
        search: currentSearch,
        status,
        paymentStatus,
        from,
        to,
        sort,
        page,
        limit: BUYER_ORDER_PAGE_SIZE,
      }),
    [currentSearch, from, page, paymentStatus, sort, status, to],
  );
  const orderIdentity = `${query}:${refreshKey}:${requestKey}`;
  const summaryIdentity = `${refreshKey}:${requestKey}`;
  const orderState: LoadState<BuyerOrderListResponse> =
    orderResult?.identity === orderIdentity ? orderResult.state : { status: "loading" };
  const summaryState: LoadState<BuyerOrderListResponse> =
    summaryResult?.identity === summaryIdentity ? summaryResult.state : { status: "loading" };

  const updateQuery = useCallback(
    (
      updates: Readonly<Record<string, string | null>>,
      resetPage = false,
    ) => {
      const params = new URLSearchParams(searchParams.toString());
      for (const [key, value] of Object.entries(updates)) {
        if (value === null || value === "") params.delete(key);
        else params.set(key, value);
      }
      if (resetPage) params.set("page", "1");
      const next = params.toString();
      router.replace(next ? `${pathname}?${next}` : pathname, { scroll: false });
    },
    [pathname, router, searchParams],
  );

  useEffect(() => {
    if (searchDraft.trim() === currentSearch) return;
    const timer = window.setTimeout(() => {
      updateQuery({ search: searchDraft.trim() || null }, true);
    }, 350);
    return () => window.clearTimeout(timer);
  }, [currentSearch, searchDraft, updateQuery]);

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
        const payload = await protectedApiRequest<unknown>(`orders/my?${query}`, {
          signal: controller.signal,
        });
        if (!active) return;
        setOrderResult({
          identity: orderIdentity,
          state: { status: "success", data: parseBuyerOrderListResponse(payload) },
        });
      } catch (error) {
        if (!active || isAbortError(error)) return;
        setOrderResult({ identity: orderIdentity, state: { status: "error" } });
      }
    }
    void loadOrders();
    return () => {
      active = false;
      controller.abort();
    };
  }, [orderIdentity, query]);

  useEffect(() => {
    if (
      orderResult?.identity !== orderIdentity ||
      orderResult.state.status !== "success"
    ) {
      return;
    }
    const lastPage = Math.max(1, orderResult.state.data.pagination.totalPages);
    if (page > lastPage) updateQuery({ page: String(lastPage) });
  }, [orderIdentity, orderResult, page, updateQuery]);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    async function loadSummary() {
      try {
        const payload = await protectedApiRequest<unknown>(
          `orders/my?page=1&limit=${BUYER_ORDER_SUMMARY_LIMIT}&sort=created-desc`,
          { signal: controller.signal },
        );
        if (!active) return;
        setSummaryResult({
          identity: summaryIdentity,
          state: { status: "success", data: parseBuyerOrderListResponse(payload) },
        });
      } catch (error) {
        if (!active || isAbortError(error)) return;
        setSummaryResult({ identity: summaryIdentity, state: { status: "error" } });
      }
    }
    void loadSummary();
    return () => {
      active = false;
      controller.abort();
    };
  }, [summaryIdentity]);

  const retry = useCallback(() => setRequestKey((value) => value + 1), []);
  const clearFilters = useCallback(() => {
    setSearchDraftState({ source: currentSearch, value: "" });
    updateQuery(
      { search: null, status: null, paymentStatus: null, from: null, to: null, sort: null },
      true,
    );
  }, [currentSearch, updateQuery]);

  const hasFilters = Boolean(currentSearch || status || paymentStatus || from || to);
  const summary =
    summaryState.status === "success" ? getBuyerOrderSummary(summaryState.data) : null;
  const filtered = hasFilters;

  const applyDatePreset = (preset: DatePreset) => {
    if (preset === "custom") return;
    const range = dateRangeForPreset(preset);
    updateQuery({ from: range.from ?? null, to: range.to ?? null }, true);
  };

  const changeSearch = (value: string) =>
    setSearchDraftState({ source: currentSearch, value: value.slice(0, 100) });

  return (
    <>
      <div className="mx-auto flex w-full max-w-[1160px] flex-col gap-6 px-page-margin py-5 lg:px-10 lg:py-8">
        <section
          aria-label="Order Summary"
          className="hidden grid-cols-1 items-stretch gap-3 md:grid md:grid-cols-3 md:gap-5"
        >
          <SummaryCard
            label="Total Orders"
            value={summary ? String(summary.totalOrders) : "—"}
            note={summaryState.status === "error" ? "Summary data unavailable" : undefined}
            icon="shopping_bag"
            accent="green"
          />
          <SummaryCard
            label="Active Orders"
            value={summary?.activeOrders === null || !summary ? "—" : String(summary.activeOrders)}
            note={
              summaryState.status === "error"
                ? "Summary data unavailable"
                : summary?.complete === false
                  ? "Summary limited to the latest 100 orders"
                  : undefined
            }
            icon="schedule"
            accent="earth"
          />
          <SummaryCard
            label="Completed Orders"
            value={
              summary?.completedOrders === null || !summary
                ? "—"
                : String(summary.completedOrders)
            }
            note={
              summaryState.status === "error"
                ? "Summary data unavailable"
                : summary?.complete === false
                  ? "Summary limited to the latest 100 orders"
                  : undefined
            }
            icon="check_circle"
            accent="green"
          />
        </section>

        <section aria-label="Filter Orders">
          <div className="hidden flex-wrap items-center gap-3 rounded-md border border-outline-variant bg-surface-container-lowest p-4 lg:flex">
            <label className="relative min-w-[220px] flex-1">
              <span className="sr-only">Search orders by reference or crop name</span>
              <Icon
                name="search"
                className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-on-surface-variant"
              />
              <input
                type="search"
                value={searchDraft}
                onChange={(event) => changeSearch(event.currentTarget.value)}
                placeholder="Search by Order ID or Crop Name..."
                maxLength={100}
                className="h-10 w-full rounded border border-outline-variant bg-surface pl-10 pr-3 font-body text-body-sm text-on-surface"
              />
            </label>
            <label>
              <span className="sr-only">Filter by order status</span>
              <select
                aria-label="Filter by order status"
                value={status ?? ""}
                onChange={(event) =>
                  updateQuery({ status: event.currentTarget.value || null }, true)
                }
                className="h-10 rounded border border-outline-variant bg-surface px-3 font-body text-body-sm text-on-surface"
              >
                <option value="">All Statuses</option>
                {BUYER_ORDER_STATUSES.map((item) => (
                  <option key={item} value={item}>
                    {ORDER_STATUS_LABELS[item]}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span className="sr-only">Filter by date range</span>
              <select
                aria-label="Filter by date range"
                value={datePreset}
                onChange={(event) => applyDatePreset(event.currentTarget.value as DatePreset)}
                className="h-10 rounded border border-outline-variant bg-surface px-3 font-body text-body-sm text-on-surface"
              >
                <option value="all">All Dates</option>
                <option value="30d">Last 30 Days</option>
                <option value="90d">Last 3 Months</option>
                {datePreset === "custom" ? <option value="custom">Custom Range</option> : null}
              </select>
            </label>
            <label>
              <span className="sr-only">Sort orders</span>
              <select
                aria-label="Sort orders"
                value={sort}
                onChange={(event) => updateQuery({ sort: event.currentTarget.value }, true)}
                className="h-10 rounded border border-outline-variant bg-surface px-3 font-body text-body-sm text-on-surface"
              >
                <option value="created-desc">Newest First</option>
                <option value="created-asc">Oldest First</option>
                <option value="harvest-asc">Earliest Harvest</option>
              </select>
            </label>
            <button
              type="button"
              onClick={clearFilters}
              className="h-10 rounded border border-outline-variant px-3.5 font-label text-label-md text-on-surface-variant hover:text-primary"
            >
              Clear Filters
            </button>
          </div>

          <div className="flex items-center gap-2 lg:hidden">
            <label className="relative min-w-0 flex-1">
              <span className="sr-only">Search orders by reference or crop name</span>
              <Icon
                name="search"
                className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-on-surface-variant"
              />
              <input
                type="search"
                value={searchDraft}
                onChange={(event) => changeSearch(event.currentTarget.value)}
                placeholder="Search Order ID or Crop..."
                maxLength={100}
                className="h-11 w-full rounded border border-outline-variant bg-surface-container-lowest pl-10 pr-3 font-body text-body-sm"
              />
            </label>
            <Button
              variant="neutral"
              className="h-11 shrink-0 px-3.5"
              onClick={() => {
                setPendingStatus(status ?? "");
                setPendingDatePreset(datePreset);
                setPendingSort(sort);
                setFilterSheetOpen(true);
              }}
            >
              <Icon name="tune" className="h-[18px] w-[18px]" />
              Filters
            </Button>
          </div>
        </section>

        <section className="overflow-hidden rounded-md border border-outline-variant bg-surface-container-lowest">
          {orderState.status === "loading" ? (
            <LoadingRows />
          ) : orderState.status === "error" ? (
            <OrdersError onRetry={retry} />
          ) : orderState.data.items.length === 0 ? (
            <OrdersEmpty filtered={filtered} onClear={clearFilters} />
          ) : (
            <>
              <OrdersTable
                orders={orderState.data.items}
                onOpenDetails={setSelectedOrderId}
              />
              <Pagination
                page={orderState.data.pagination.page}
                totalPages={orderState.data.pagination.totalPages}
                total={orderState.data.pagination.total}
                pageSize={orderState.data.pagination.limit}
                onPageChange={(nextPage) => updateQuery({ page: String(nextPage) })}
              />
            </>
          )}
        </section>
      </div>

      {filterSheetOpen ? (
        <div
          ref={filterDialogRef}
          className="fixed inset-0 z-50 flex items-end bg-on-surface/40 lg:hidden"
          onClick={(event) => {
            if (event.target === event.currentTarget) closeFilterSheet();
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="filter-sheet-title"
            className="flex w-full flex-col gap-4 rounded-t-xl border-t border-outline-variant bg-surface-container-lowest p-5"
          >
            <div className="flex items-center justify-between">
              <h2 id="filter-sheet-title" className="font-headline text-headline-sm">
                Filter Orders
              </h2>
              <button
                type="button"
                aria-label="Close filters"
                onClick={closeFilterSheet}
                className="flex h-9 w-9 items-center justify-center rounded border border-outline-variant"
              >
                <Icon name="close" className="h-5 w-5" />
              </button>
            </div>
            <label className="font-label text-label-sm text-on-surface-variant">
              Order Status
              <select
                value={pendingStatus}
                onChange={(event) => setPendingStatus(event.currentTarget.value as StatusFilter)}
                className="mt-1 h-11 w-full rounded border border-outline-variant bg-surface px-3 font-body text-body-sm text-on-surface"
              >
                <option value="">All Statuses</option>
                {BUYER_ORDER_STATUSES.map((item) => (
                  <option key={item} value={item}>
                    {ORDER_STATUS_LABELS[item]}
                  </option>
                ))}
              </select>
            </label>
            <label className="font-label text-label-sm text-on-surface-variant">
              Date Range
              <select
                value={pendingDatePreset}
                onChange={(event) =>
                  setPendingDatePreset(event.currentTarget.value as DatePreset)
                }
                className="mt-1 h-11 w-full rounded border border-outline-variant bg-surface px-3 font-body text-body-sm text-on-surface"
              >
                <option value="all">All Dates</option>
                <option value="30d">Last 30 Days</option>
                <option value="90d">Last 3 Months</option>
                {pendingDatePreset === "custom" ? (
                  <option value="custom">Custom Range</option>
                ) : null}
              </select>
            </label>
            <label className="font-label text-label-sm text-on-surface-variant">
              Sort By
              <select
                value={pendingSort}
                onChange={(event) => setPendingSort(event.currentTarget.value as BuyerOrderSort)}
                className="mt-1 h-11 w-full rounded border border-outline-variant bg-surface px-3 font-body text-body-sm text-on-surface"
              >
                <option value="created-desc">Newest First</option>
                <option value="created-asc">Oldest First</option>
                <option value="harvest-asc">Earliest Harvest</option>
              </select>
            </label>
            <div className="flex gap-3">
              <Button
                variant="outline"
                className="flex-1"
                onClick={() => {
                  clearFilters();
                  closeFilterSheet();
                }}
              >
                Clear
              </Button>
              <Button
                fullWidth
                className="flex-1"
                onClick={() => {
                  const range =
                    pendingDatePreset === "custom"
                      ? { from, to }
                      : dateRangeForPreset(pendingDatePreset);
                  updateQuery(
                    {
                      status: pendingStatus || null,
                      from: range.from ?? null,
                      to: range.to ?? null,
                      sort: pendingSort === "created-desc" ? null : pendingSort,
                    },
                    true,
                  );
                  setFilterSheetOpen(false);
                }}
              >
                Apply Filters
              </Button>
            </div>
          </section>
        </div>
      ) : null}

      {selectedOrderId ? (
        <OrderDetailsDialog
          key={selectedOrderId}
          orderId={selectedOrderId}
          onClose={() => setSelectedOrderId(null)}
        />
      ) : null}
    </>
  );
}
