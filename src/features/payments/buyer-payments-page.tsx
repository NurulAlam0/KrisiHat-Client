"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icons";
import { protectedApiRequest } from "@/lib/api-client";
import { formatBdt } from "@/features/batches/batch-display";
import {
  BUYER_PAYMENT_STATUSES,
  BUYER_PAYMENT_PAGE_SIZE,
  BUYER_PAYMENT_SORTS,
  buildBuyerPaymentQuery,
  parseBuyerPaymentListResponse,
  type BuyerPayment,
  type BuyerPaymentListResponse,
  type BuyerPaymentSort,
  type BuyerPaymentStatus,
} from "./payment-contract";

type LoadState =
  | { readonly status: "loading" }
  | { readonly status: "error" }
  | { readonly status: "success"; readonly data: BuyerPaymentListResponse };

function isPaymentStatus(value: string | null): value is BuyerPaymentStatus {
  return value !== null && BUYER_PAYMENT_STATUSES.some((status) => status === value);
}

function isPaymentSort(value: string | null): value is BuyerPaymentSort {
  return value !== null && BUYER_PAYMENT_SORTS.some((sort) => sort === value);
}

function formatDate(value: string): string {
  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date(value));
}

function paymentStatusLabel(status: BuyerPaymentStatus): string {
  const labels: Record<BuyerPaymentStatus, string> = {
    pending: "Pending",
    succeeded: "Successful",
    failed: "Failed",
    cancelled: "Cancelled",
    refund_pending: "Refund Pending",
    refunded: "Refunded",
  };
  return labels[status];
}

function PaymentStatusBadge({ status }: { status: BuyerPaymentStatus }) {
  const styles: Record<BuyerPaymentStatus, string> = {
    pending: "bg-tertiary-container text-on-tertiary-container",
    succeeded: "bg-secondary-container text-on-secondary-container",
    failed: "border border-error/30 bg-surface-container-lowest text-error",
    cancelled: "bg-surface-container-high text-on-surface-variant",
    refund_pending: "bg-tertiary-container text-on-tertiary-container",
    refunded: "bg-primary-container text-on-primary-container",
  };
  return <Badge variant="neutral" className={styles[status]}>{paymentStatusLabel(status)}</Badge>;
}

function minorUnitAmount(payment: BuyerPayment): string {
  if (payment.currency.toLowerCase() === "bdt") {
    return formatBdt(payment.amount / 100);
  }
  return `${payment.amount} ${payment.currency.toUpperCase()} minor units`;
}

function SummaryCard({
  label,
  value,
  count,
  icon,
  accent,
}: {
  label: string;
  value: string;
  count: string;
  icon: "receipt_long" | "verified" | "schedule";
  accent: "green" | "earth";
}) {
  return (
    <article className="flex items-center justify-between rounded-md border border-outline-variant bg-surface-container-lowest p-5">
      <div>
        <span className="font-label text-label-md text-on-surface-variant">{label}</span>
        <p className="font-headline text-headline-lg tabular-nums text-on-surface">{value}</p>
        <span className="font-body text-body-sm tabular-nums text-on-surface-variant">{count}</span>
      </div>
      <span className={`flex h-10 w-10 items-center justify-center rounded ${accent === "green" ? "bg-secondary-container text-on-secondary-container" : "bg-tertiary-container text-on-tertiary-container"}`}>
        <Icon name={icon} className="h-5 w-5" />
      </span>
    </article>
  );
}

export function BuyerPaymentsPage() {
  const pathname = usePathname();
  void pathname;
  const router = useRouter();
  const searchParams = useSearchParams();
  const [load, setLoad] = useState<LoadState>({ status: "loading" });
  const [retry, setRetry] = useState(0);
  const [searchDraft, setSearchDraft] = useState(searchParams.get("search") ?? "");

  const statusParam = searchParams.get("status");
  const status: BuyerPaymentStatus | undefined = isPaymentStatus(statusParam) ? statusParam : undefined;
  const currency = searchParams.get("currency")?.trim().toLowerCase() || undefined;
  const from = searchParams.get("from")?.trim() || undefined;
  const to = searchParams.get("to")?.trim() || undefined;
  const sortParam = searchParams.get("sort");
  const sort: BuyerPaymentSort = isPaymentSort(sortParam) ? sortParam : "created-desc";
  const pageParam = Number(searchParams.get("page") ?? "1");
  const page = Number.isSafeInteger(pageParam) && pageParam >= 1 ? pageParam : 1;

  const updateParams = useCallback((changes: Record<string, string | undefined>) => {
    const params = new URLSearchParams(searchParams.toString());
    for (const [key, value] of Object.entries(changes)) {
      if (!value) params.delete(key);
      else params.set(key, value);
    }
    if (!("page" in changes)) params.set("page", "1");
    router.replace(`/dashboard/user/payments${params.size ? `?${params.toString()}` : ""}`);
  }, [router, searchParams]);

  useEffect(() => {
    const controller = new AbortController();
    const query = buildBuyerPaymentQuery({
      search: searchParams.get("search") ?? undefined,
      status,
      currency,
      from,
      to,
      sort,
      page,
      limit: BUYER_PAYMENT_PAGE_SIZE,
    });
    protectedApiRequest<unknown>(`payments/my?${query}`, { signal: controller.signal })
      .then((payload) => setLoad({ status: "success", data: parseBuyerPaymentListResponse(payload) }))
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === "AbortError") return;
        setLoad({ status: "error" });
      });
    return () => controller.abort();
  }, [currency, from, page, retry, searchParams, sort, status, to]);

  const data = load.status === "success" ? load.data : null;
  const hasFilters = Boolean(searchParams.get("search") || status || currency || from || to);

  const summaryCards = useMemo(() => {
    if (!data) return null;
    const pendingCount = data.items.filter((item) => item.status === "pending").length;
    const successfulCount = data.items.filter((item) => item.status === "succeeded").length;
    return (
      <section aria-label="Payment Summary" className="grid grid-cols-1 gap-5 md:grid-cols-3">
        <SummaryCard
          label="Total Payment Attempts"
          value={formatBdt(data.summary.grossSuccessfulPaymentsBdt)}
          count={`${data.pagination.total} records`}
          icon="receipt_long"
          accent="green"
        />
        <SummaryCard
          label="Successful Payments"
          value={formatBdt(data.summary.grossSuccessfulPaymentsBdt)}
          count={`${successfulCount} on this page`}
          icon="verified"
          accent="green"
        />
        <SummaryCard
          label="Pending Payments"
          value={formatBdt(data.summary.refundPendingBdt)}
          count={`${pendingCount} on this page`}
          icon="schedule"
          accent="earth"
        />
      </section>
    );
  }, [data]);

  return (
    <div className="mx-auto flex w-full max-w-[1160px] flex-1 flex-col gap-6 px-page-margin py-6 lg:px-10 lg:py-8">
          {summaryCards}

          <section aria-label="Filter Payments" className="flex flex-wrap items-center gap-3 rounded-md border border-outline-variant bg-surface-container-lowest p-4">
            <div className="relative min-w-[220px] flex-1">
              <Icon name="search" className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-on-surface-variant" />
              <input
                type="search"
                value={searchDraft}
                onChange={(event) => setSearchDraft(event.target.value)}
                onBlur={() => updateParams({ search: searchDraft.trim() || undefined })}
                onKeyDown={(event) => {
                  if (event.key === "Enter") updateParams({ search: searchDraft.trim() || undefined });
                }}
                placeholder="Search by Payment ID or Order ID..."
                className="h-10 w-full rounded border border-outline-variant bg-surface pl-10 pr-3 font-body text-body-sm text-on-surface"
              />
            </div>
            <select
              aria-label="Filter by payment status"
              value={status ?? ""}
              onChange={(event) => updateParams({ status: event.target.value || undefined })}
              className="h-10 rounded border border-outline-variant bg-surface px-3 font-body text-body-sm"
            >
              <option value="">All Statuses</option>
              {BUYER_PAYMENT_STATUSES.map((value) => (
                <option key={value} value={value}>{paymentStatusLabel(value)}</option>
              ))}
            </select>
            <select
              aria-label="Filter by currency"
              value={currency ?? ""}
              onChange={(event) => updateParams({ currency: event.target.value || undefined })}
              className="h-10 rounded border border-outline-variant bg-surface px-3 font-body text-body-sm"
            >
              <option value="">All Currencies</option>
              <option value="bdt">BDT</option>
            </select>
            <select
              aria-label="Sort payments"
              value={sort}
              onChange={(event) => updateParams({ sort: event.target.value })}
              className="h-10 rounded border border-outline-variant bg-surface px-3 font-body text-body-sm"
            >
              <option value="created-desc">Newest First</option>
              <option value="created-asc">Oldest First</option>
            </select>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setSearchDraft("");
                router.replace("/dashboard/user/payments");
              }}
            >
              Clear Filters
            </Button>
          </section>

          <section aria-label="Payment Records" className="overflow-hidden rounded-md border border-outline-variant bg-surface-container-lowest">
            {load.status === "loading" ? (
              <div role="status" className="flex flex-col gap-3 p-5">
                {Array.from({ length: 5 }, (_, index) => (
                  <div key={index} className="h-12 animate-pulse rounded bg-surface-container motion-reduce:animate-none" />
                ))}
              </div>
            ) : load.status === "error" ? (
              <div className="flex flex-col items-center gap-3.5 px-5 py-10 text-center">
                <Icon name="error_outline" className="h-7 w-7 text-error" />
                <h2 className="font-headline text-headline-sm">Could not load your payments</h2>
                <Button variant="outline" onClick={() => setRetry((value) => value + 1)}>
                  <Icon name="refresh" className="h-[18px] w-[18px]" /> Retry
                </Button>
              </div>
            ) : data && data.items.length === 0 ? (
              <div className="flex flex-col items-center gap-3.5 px-5 py-12 text-center">
                <Icon name={hasFilters ? "search_off" : "receipt_long"} className="h-7 w-7 text-on-surface-variant" />
                <h2 className="font-headline text-headline-sm">
                  {hasFilters ? "No payments match your filters" : "You have no payment attempts"}
                </h2>
                {hasFilters ? (
                  <Button variant="outline" onClick={() => router.replace("/dashboard/user/payments")}>Clear Filters</Button>
                ) : null}
              </div>
            ) : data ? (
              <>
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left">
                    <thead>
                      <tr className="border-b border-outline-variant bg-surface-container-low font-label text-label-sm uppercase text-on-surface-variant">
                        <th className="px-5 py-3.5">Payment</th>
                        <th className="px-4 py-3.5">Order</th>
                        <th className="px-4 py-3.5">Crop</th>
                        <th className="px-4 py-3.5">Date</th>
                        <th className="px-4 py-3.5">Amount</th>
                        <th className="px-4 py-3.5">Method</th>
                        <th className="px-4 py-3.5">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-outline-variant font-body text-body-sm">
                      {data.items.map((payment) => (
                        <tr key={payment._id} className="hover:bg-surface-container-low/50">
                          <td className="px-5 py-3.5 font-mono text-mono-sm">{payment.paymentRef ?? "—"}</td>
                          <td className="px-4 py-3.5 font-mono text-mono-sm text-on-surface-variant">{payment.orderRef ?? "—"}</td>
                          <td className="px-4 py-3.5 font-title text-title-md">{payment.cropName}</td>
                          <td className="px-4 py-3.5 text-on-surface-variant">{formatDate(payment.createdAt)}</td>
                          <td className="px-4 py-3.5 font-bold tabular-nums">{minorUnitAmount(payment)}</td>
                          <td className="px-4 py-3.5 text-on-surface-variant">
                            {payment.paymentMethodType ?? "Stripe Checkout"}
                          </td>
                          <td className="px-4 py-3.5"><PaymentStatusBadge status={payment.status} /></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {data.pagination.totalPages > 1 ? (
                  <nav aria-label="Payment pagination" className="flex items-center justify-between border-t border-outline-variant px-5 py-3">
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={data.pagination.page <= 1}
                      onClick={() => updateParams({ page: String(data.pagination.page - 1) })}
                    >
                      Previous
                    </Button>
                    <span className="font-body text-body-sm text-on-surface-variant">
                      Page {data.pagination.page} of {data.pagination.totalPages}
                    </span>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={data.pagination.page >= data.pagination.totalPages}
                      onClick={() => updateParams({ page: String(data.pagination.page + 1) })}
                    >
                      Next
                    </Button>
                  </nav>
                ) : null}
              </>
            ) : null}
          </section>
        </div>
  );
}
