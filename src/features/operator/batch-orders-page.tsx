"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { Icon } from "@/components/ui/icons";
import { protectedApiRequest } from "@/lib/api-client";
import { formatBdt } from "@/features/batches/batch-display";
import { OperatorDashboardGuard, OperatorDashboardShell } from "./operator-shell";
import { parseOperatorOrderList, type OperatorOrderListResponse } from "./operator-contract";
import { useTranslation } from "@/i18n/use-translation";

type LoadState =
  | { status: "loading" }
  | { status: "error" }
  | { status: "success"; data: OperatorOrderListResponse };

export function BatchOrdersPage() {
  const { t } = useTranslation();
  const params = useParams();
  const router = useRouter();
  const searchParams = useSearchParams();
  const id = typeof params.id === "string" ? params.id : "";
  const [load, setLoad] = useState<LoadState>({ status: "loading" });
  const [retry, setRetry] = useState(0);

  const page = Number(searchParams.get("page") ?? "1");
  const search = searchParams.get("search") ?? "";
  const status = searchParams.get("status") ?? "";
  const paymentStatus = searchParams.get("paymentStatus") ?? "";

  useEffect(() => {
    if (!id) return;
    const controller = new AbortController();
    const query = new URLSearchParams();
    if (search) query.set("search", search);
    if (status) query.set("status", status);
    if (paymentStatus) query.set("paymentStatus", paymentStatus);
    query.set("page", String(Number.isSafeInteger(page) && page >= 1 ? page : 1));
    query.set("limit", "9");
    protectedApiRequest<unknown>(`batches/${encodeURIComponent(id)}/orders?${query.toString()}`, { signal: controller.signal })
      .then((value) => setLoad({ status: "success", data: parseOperatorOrderList(value) }))
      .catch((error) => {
        if (error instanceof DOMException && error.name === "AbortError") return;
        setLoad({ status: "error" });
      });
    return () => controller.abort();
  }, [id, page, paymentStatus, retry, search, status]);

  const update = (changes: Record<string, string>) => {
    const next = new URLSearchParams(searchParams.toString());
    for (const [key, value] of Object.entries(changes)) {
      if (!value) next.delete(key); else next.set(key, value);
    }
    if (!("page" in changes)) next.set("page", "1");
    router.replace(`/dashboard/operator/my-batches/${id}?${next.toString()}`);
  };

  const data = load.status === "success" ? load.data : null;
  return (
    <OperatorDashboardGuard>
      <OperatorDashboardShell>
        <main id="main-content" className="mx-auto flex w-full max-w-[1160px] flex-1 flex-col gap-6 px-page-margin py-6 lg:px-10 lg:py-8">
          <div className="flex justify-end">
            <ButtonLink href="/dashboard/operator/my-batches" variant="outline">
              <Icon name="arrow_back" className="h-[18px] w-[18px]" /> {t("operator.batchOrders.backToMyBatches")}
            </ButtonLink>
          </div>

          {load.status === "loading" ? (
            <div role="status" className="h-64 animate-pulse rounded-md bg-surface-container" />
          ) : load.status === "error" ? (
            <div className="flex flex-col items-center gap-3 rounded-md border border-outline-variant bg-surface-container-lowest py-12 text-center">
              <Icon name="error_outline" className="h-7 w-7 text-error" />
              <h2 className="font-headline text-headline-sm">{t("operator.batchOrders.couldNotLoadBatchOrders")}</h2>
              <Button variant="outline" onClick={() => setRetry((value) => value + 1)}><Icon name="refresh" className="h-[18px] w-[18px]" /> {t("operator.retry")}</Button>
            </div>
          ) : data ? (
            <>
              <section className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
                {([
                  [t("operator.batchOrders.totalOrders"), data.summary.totalOrders, "shopping_bag"],
                  [t("operator.batchOrders.activeOrders"), data.summary.activeOrders, "schedule"],
                  [t("operator.batchOrders.soldKgShort"), data.summary.soldKg, "eco"],
                  [t("operator.batchOrders.netCollected"), formatBdt(data.summary.netCollectedBdt), "payments"],
                ] as const).map(([label, value, icon]) => (
                  <article key={String(label)} className="flex items-center justify-between rounded-md border border-outline-variant bg-surface-container-lowest p-5">
                    <div><span className="font-label text-label-md text-on-surface-variant">{label}</span><p className="font-headline text-headline-lg tabular-nums">{typeof value === "number" ? value : value}</p></div>
                    <span className="flex h-10 w-10 items-center justify-center rounded bg-secondary-container text-on-secondary-container"><Icon name={icon} className="h-5 w-5" /></span>
                  </article>
                ))}
              </section>

              {data.summary.refundPendingBdt > 0 || data.summary.totalRefundPendingBdt > 0 ? (
                <div className="rounded-md border border-tertiary/40 bg-tertiary-container/60 p-4 font-body text-body-sm text-on-tertiary-container">
                  {t("operator.batchOrders.refundPending")}: {formatBdt(data.summary.totalRefundPendingBdt)}. {t("operator.batchOrders.thisIsAReconciliationState")}
                </div>
              ) : null}

              <section className="flex flex-wrap gap-3 rounded-md border border-outline-variant bg-surface-container-lowest p-4">
                <input defaultValue={search} onKeyDown={(event) => event.key === "Enter" && update({ search: event.currentTarget.value })} placeholder={t("operator.batchOrders.searchBuyerOrOrderReference")} className="h-10 min-w-[220px] flex-1 rounded border border-outline-variant bg-surface px-3" />
                <select value={status} onChange={(event) => update({ status: event.target.value })} className="h-10 rounded border border-outline-variant bg-surface px-3">
                  <option value="">​{t("operator.batchOrders.allOrderStatuses")}</option>
                  {["pending", "confirmed", "dispatched", "delivered", "failed", "cancelled"].map((value) => <option key={value} value={value}>{value}</option>)}
                </select>
                <select value={paymentStatus} onChange={(event) => update({ paymentStatus: event.target.value })} className="h-10 rounded border border-outline-variant bg-surface px-3">
                  <option value="">​{t("operator.batchOrders.allPaymentStates")}</option>
                  <option value="unpaid">{t("operator.batchOrders.unpaid")}</option>
                  <option value="paid">{t("operator.batchOrders.paidShort")}</option>
                  <option value="refund_pending">{t("operator.batchOrders.refundPending")}</option>
                </select>
              </section>

              <section className="overflow-hidden rounded-md border border-outline-variant bg-surface-container-lowest">
                {data.items.length === 0 ? (
                  <div className="flex flex-col items-center gap-3 py-12 text-center">
                    <Icon name="shopping_bag" className="h-7 w-7 text-on-surface-variant" />
                    <h2 className="font-headline text-headline-sm">{t("operator.batchOrders.noOrdersFound")}</h2>
                  </div>
                ) : (
                  <>
                    <div className="overflow-x-auto">
                      <table className="w-full border-collapse text-left">
                        <thead><tr className="border-b border-outline-variant bg-surface-container-low font-label text-label-sm uppercase text-on-surface-variant">
                          <th className="px-5 py-3.5">{t("operator.batchOrders.order")}</th><th className="px-4 py-3.5">{t("operator.batchOrders.buyer")}</th><th className="px-4 py-3.5">{t("operator.batchOrders.delivery")}</th><th className="px-4 py-3.5">{t("operator.batchOrders.quantityShort")}</th><th className="px-4 py-3.5">{t("operator.batchOrders.total")}</th><th className="px-4 py-3.5">{t("operator.myBatches.status")}</th>
                        </tr></thead>
                        <tbody className="divide-y divide-outline-variant font-body text-body-sm">
                          {data.items.map((order) => (
                            <tr key={order._id}>
                              <td className="px-5 py-3.5 font-mono text-mono-sm">{order.orderRef}</td>
                              <td className="px-4 py-3.5"><div className="font-title text-title-md">{order.buyerName}</div><div className="text-on-surface-variant">{order.buyerPhone}</div></td>
                              <td className="px-4 py-3.5"><div>{order.deliveryDistrict}</div><div className="max-w-xs text-on-surface-variant">{order.deliveryAddress}</div></td>
                              <td className="px-4 py-3.5">{order.quantityKg} kg</td>
                              <td className="px-4 py-3.5 font-bold">{formatBdt(order.totalAmount)}</td>
                              <td className="px-4 py-3.5"><Badge variant="neutral">{order.status}</Badge><div className="mt-1 text-label-sm text-on-surface-variant">{order.paymentStatus}</div></td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    {data.pagination.totalPages > 1 ? (
                      <nav className="flex items-center justify-between border-t border-outline-variant px-5 py-3">
                        <Button variant="outline" size="sm" disabled={data.pagination.page <= 1} onClick={() => update({ page: String(data.pagination.page - 1) })}>{t("batches.previous")}</Button>
                        <span className="font-body text-body-sm">{t("operator.batchOrders.pageOfOrders")} {data.pagination.page} {t("operator.batchOrders.ofOrders")} {data.pagination.totalPages}</span>
                        <Button variant="outline" size="sm" disabled={data.pagination.page >= data.pagination.totalPages} onClick={() => update({ page: String(data.pagination.page + 1) })}>{t("batches.next")}</Button>
                      </nav>
                    ) : null}
                  </>
                )}
              </section>
            </>
          ) : null}
        </main>
      </OperatorDashboardShell>
    </OperatorDashboardGuard>
  );
}
