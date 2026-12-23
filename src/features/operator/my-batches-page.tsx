"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { Icon } from "@/components/ui/icons";
import { ApiRequestError, protectedApiRequest } from "@/lib/api-client";
import { ImageUploadField } from "@/components/ui/image-upload-field";
import { formatBdt, formatHarvestDate } from "@/features/batches/batch-display";
import { BatchImage } from "@/features/batches/batch-image";
import { OperatorDashboardGuard, OperatorDashboardShell } from "./operator-shell";
import { parseOperatorBatchList, type OperatorBatch, type OperatorBatchListResponse } from "./operator-contract";
import { useToast } from "@/components/ui/toast";
import { useTranslation } from "@/i18n/use-translation";

type LoadState =
  | { status: "loading" }
  | { status: "error" }
  | { status: "success"; data: OperatorBatchListResponse };

export function MyBatchesPage() {
  const { t } = useTranslation();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [load, setLoad] = useState<LoadState>({ status: "loading" });
  const [retry, setRetry] = useState(0);
  const [actionError, setActionError] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<null | { batch: OperatorBatch; action: "delete" | "edit" | "dispatched" | "cancelled" | "delivered" }>(null);
  const [editValues, setEditValues] = useState({ title: "", description: "", pricePerKg: "", deliveryCharge: "", image: "" });
  const { toast } = useToast();

  const page = Number(searchParams.get("page") ?? "1");
  const search = searchParams.get("search") ?? "";
  const status = searchParams.get("status") ?? "";
  const sort = searchParams.get("sort") ?? "created-desc";

  const update = useCallback((changes: Record<string, string>) => {
    const params = new URLSearchParams(searchParams.toString());
    for (const [key, value] of Object.entries(changes)) {
      if (!value) params.delete(key); else params.set(key, value);
    }
    if (!("page" in changes)) params.set("page", "1");
    router.replace(`/dashboard/operator/my-batches${params.size ? `?${params.toString()}` : ""}`);
  }, [router, searchParams]);

  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams();
    if (search) params.set("search", search);
    if (status) params.set("status", status);
    params.set("sort", sort);
    params.set("page", String(Number.isSafeInteger(page) && page >= 1 ? page : 1));
    params.set("limit", "9");
    protectedApiRequest<unknown>(`operator/batches?${params.toString()}`, { signal: controller.signal })
      .then((value) => setLoad({ status: "success", data: parseOperatorBatchList(value) }))
      .catch((error) => {
        if (error instanceof DOMException && error.name === "AbortError") return;
        setLoad({ status: "error" });
      });
    return () => controller.abort();
  }, [page, retry, search, sort, status]);

  const runAction = async () => {
    if (!confirm) return;
    setActionError(null);
    try {
      if (confirm.action === "delete") {
        await protectedApiRequest<unknown>(`batches/${confirm.batch._id}`, { method: "DELETE" });
      } else if (confirm.action === "edit") {
        if (editValues.image.trim() === "") {
          setActionError(t("operator.myBatches.aBatchImageIsRequired"));
          return;
        }
        await protectedApiRequest<unknown>(`batches/${confirm.batch._id}`, {
          method: "PATCH",
          headers: { "If-Match": `"${confirm.batch.updatedAt}"` },
          body: {
            title: editValues.title,
            description: editValues.description,
            pricePerKg: Number(editValues.pricePerKg),
            deliveryCharge: Number(editValues.deliveryCharge),
            ...(editValues.image !== confirm.batch.image ? { image: editValues.image } : {}),
          },
        });
      } else {
        await protectedApiRequest<unknown>(`batches/${confirm.batch._id}/status`, {
          method: "PATCH",
          body: { status: confirm.action },
        });
      }
      setConfirm(null);
      setRetry((value) => value + 1);
      const actionLabels: Record<NonNullable<typeof confirm>["action"], string> = {
        delete: t("operator.myBatches.batchDeleted"),
        edit: t("operator.myBatches.batchUpdated"),
        dispatched: t("operator.myBatches.batchMarkedDispatched"),
        cancelled: t("operator.myBatches.batchCancelled"),
        delivered: t("operator.myBatches.batchMarkedDelivered"),
      };
      toast({ variant: "success", title: actionLabels[confirm.action], description: `Harvest batch "${confirm.batch.title}" was ${confirm.action}.` });
    } catch (error) {
      setActionError(error instanceof ApiRequestError ? error.message : "The batch action could not be completed.");
      toast({ variant: "error", title: "Batch action failed", description: error instanceof ApiRequestError ? error.message : "Please try again." });
    }
  };

  const data = load.status === "success" ? load.data : null;
  const summary = data ? {
    total: data.pagination.total,
    open: data.items.filter((batch) => batch.status === "open").length,
    sold: data.items.reduce((sum, batch) => sum + batch.soldKg, 0),
  } : null;

  return (
    <OperatorDashboardGuard>
      <OperatorDashboardShell>
        <main id="main-content" className="mx-auto flex w-full max-w-[1160px] flex-1 flex-col gap-6 px-page-margin py-6 lg:px-10 lg:py-8">
          <div className="flex justify-end">
            <ButtonLink href="/dashboard/operator/add-batch"><Icon name="add_circle" className="h-[18px] w-[18px]" /> {t("operator.myBatches.addNewBatch")}</ButtonLink>
          </div>

          {summary ? (
            <section className="grid grid-cols-1 gap-5 sm:grid-cols-3">
              {([
                [t("operator.myBatches.totalBatches"), String(summary.total), "inventory_2"],
                [t("operator.myBatches.openBatches"), String(summary.open), "eco"],
                [t("operator.myBatches.soldKg"), `${summary.sold.toLocaleString("en-US")} ${t("batches.kg")}`, "shopping_basket"],
              ] as const).map(([label, value, icon]) => (
                <article key={label} className="flex items-center justify-between rounded-md border border-outline-variant bg-surface-container-lowest p-5">
                  <div><span className="font-label text-label-md text-on-surface-variant">{label}</span><p className="font-headline text-headline-lg tabular-nums">{value}</p></div>
                  <span className="flex h-10 w-10 items-center justify-center rounded bg-secondary-container text-on-secondary-container"><Icon name={icon} className="h-5 w-5" /></span>
                </article>
              ))}
            </section>
          ) : null}

          <section className="flex flex-wrap items-center gap-3 rounded-md border border-outline-variant bg-surface-container-lowest p-4">
            <div className="relative min-w-[220px] flex-1">
              <Icon name="search" className="absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-on-surface-variant" />
              <input defaultValue={search} onKeyDown={(event) => event.key === "Enter" && update({ search: (event.currentTarget.value) })} placeholder={t("operator.myBatches.searchBatchTitleOrCrop")} className="h-10 w-full rounded border border-outline-variant bg-surface pl-10 pr-3" />
            </div>
            <select value={status} onChange={(event) => update({ status: event.target.value })} className="h-10 rounded border border-outline-variant bg-surface px-3">
              <option value="">​{t("operator.myBatches.allStatuses")}</option>
              <option value="open">{t("operator.myBatches.open")}</option>
              <option value="dispatched">{t("operator.myBatches.dispatched")}</option>
              <option value="delivered">{t("operator.myBatches.delivered")}</option>
              <option value="cancelled">{t("operator.myBatches.cancelled")}</option>
            </select>
            <select value={sort} onChange={(event) => update({ sort: event.target.value })} className="h-10 rounded border border-outline-variant bg-surface px-3">
              <option value="created-desc">{t("operator.myBatches.newestFirst")}</option>
              <option value="harvest-asc">{t("operator.myBatches.harvestDate")}</option>
              <option value="price-asc">{t("operator.myBatches.priceLowToHigh")}</option>
              <option value="price-desc">{t("operator.myBatches.priceHighToLow")}</option>
            </select>
          </section>

          {actionError ? <div role="alert" className="rounded border border-outline-variant bg-tertiary-container p-3 font-body text-body-sm">{actionError}</div> : null}

          <section className="overflow-hidden rounded-md border border-outline-variant bg-surface-container-lowest">
            {load.status === "loading" ? (
              <div className="p-5">{Array.from({ length: 4 }, (_, index) => <div key={index} className="mb-3 h-12 animate-pulse rounded bg-surface-container" />)}</div>
            ) : load.status === "error" ? (
              <div className="flex flex-col items-center gap-3 py-10 text-center">
                <Icon name="error_outline" className="h-7 w-7 text-error" />
                <h2 className="font-headline text-headline-sm">{t("operator.myBatches.couldNotLoadBatches")}</h2>
                <Button variant="outline" onClick={() => setRetry((value) => value + 1)}><Icon name="refresh" className="h-[18px] w-[18px]" /> {t("operator.retry")}</Button>
              </div>
            ) : data?.items.length === 0 ? (
              <div className="flex flex-col items-center gap-3 py-12 text-center">
                <Icon name="inventory_2" className="h-7 w-7 text-on-surface-variant" />
                <h2 className="font-headline text-headline-sm">{t("operator.myBatches.noBatchesFound")}</h2>
                <ButtonLink href="/dashboard/operator/add-batch">{t("operator.myBatches.addNewBatch")}</ButtonLink>
              </div>
            ) : data ? (
              <>
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left">
                    <thead><tr className="border-b border-outline-variant bg-surface-container-low font-label text-label-sm uppercase text-on-surface-variant">
                      <th className="px-5 py-3.5">{t("operator.myBatches.batch")}</th><th className="px-4 py-3.5">{t("operator.myBatches.harvest")}</th><th className="px-4 py-3.5">{t("operator.myBatches.stock")}</th><th className="px-4 py-3.5">{t("operator.myBatches.price")}</th><th className="px-4 py-3.5">{t("operator.myBatches.status")}</th><th className="px-5 py-3.5 text-right">{t("operator.myBatches.actions")}</th>
                    </tr></thead>
                    <tbody className="divide-y divide-outline-variant font-body text-body-sm">
                      {data.items.map((batch) => (
                        <tr key={batch._id} className="hover:bg-surface-container-low/50">
                          <td className="px-5 py-3.5">
                            <div className="flex items-center gap-3">
                              <span className="h-12 w-12 shrink-0 overflow-hidden rounded border border-outline-variant bg-surface-container">
                                <BatchImage
                                  src={batch.image}
                                  alt={`${batch.cropName} harvest`}
                                  className="block h-full w-full object-cover"
                                />
                              </span>
                              <div>
                                <div className="font-title text-title-md">{batch.title}</div>
                                <div className="text-on-surface-variant">{batch.cropName}</div>
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-3.5">{formatHarvestDate(batch.harvestDate)}</td>
                          <td className="px-4 py-3.5">{batch.availableKg}/{batch.totalKg} kg</td>
                          <td className="px-4 py-3.5">{formatBdt(batch.pricePerKg)} / kg</td>
                          <td className="px-4 py-3.5"><Badge variant="neutral">{batch.status}</Badge></td>
                          <td className="px-5 py-3.5">
                            <div className="flex justify-end gap-2">
                              <Link href={`/dashboard/operator/my-batches/${batch._id}`} className="font-label text-label-md text-primary">{t("operator.myBatches.orders")}</Link>
                              {batch.status === "open" ? <button type="button" title={t("operator.myBatches.edit")} onClick={() => {
                                setEditValues({ title: batch.title, description: batch.description, pricePerKg: String(batch.pricePerKg), deliveryCharge: String(batch.deliveryCharge), image: batch.image });
                                setConfirm({ batch, action: "edit" });
                              }} className="text-primary"><Icon name="edit" className="h-4 w-4" /></button> : null}
                              {batch.status === "open" ? <button type="button" title={t("operator.myBatches.markBatchDispatched")} onClick={() => setConfirm({ batch, action: "dispatched" })} className="font-label text-label-md text-primary">{t("operator.myBatches.dispatch")}</button> : null}
                              {batch.status === "open" ? <button type="button" title={t("operator.myBatches.cancelBatch")} onClick={() => setConfirm({ batch, action: "cancelled" })} className="text-error"><Icon name="cancel" className="h-4 w-4" /></button> : null}
                              {batch.status === "dispatched" ? <button type="button" onClick={() => setConfirm({ batch, action: "delivered" })} className="font-label text-label-md text-primary">{t("operator.myBatches.deliver")}</button> : null}
                              {batch.status === "open" ? <button type="button" title={t("operator.myBatches.deleteBatch")} onClick={() => setConfirm({ batch, action: "delete" })} className="text-error"><Icon name="delete" className="h-4 w-4" /></button> : null}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {data.pagination.totalPages > 1 ? (
                  <nav className="flex items-center justify-between border-t border-outline-variant px-5 py-3">
                    <Button variant="outline" size="sm" disabled={data.pagination.page <= 1} onClick={() => update({ page: String(data.pagination.page - 1) })}>{t("batches.previous")}</Button>
                    <span className="font-body text-body-sm text-on-surface-variant">{t("operator.myBatches.pageOfBatches")} {data.pagination.page} {t("batches.of")} {data.pagination.totalPages}</span>
                    <Button variant="outline" size="sm" disabled={data.pagination.page >= data.pagination.totalPages} onClick={() => update({ page: String(data.pagination.page + 1) })}>{t("batches.next")}</Button>
                  </nav>
                ) : null}
              </>
            ) : null}
          </section>
        </main>

        {confirm ? (
          <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-on-surface/40 p-4" onClick={(event) => event.target === event.currentTarget && setConfirm(null)}>
            <div className="w-full max-w-md rounded-md border border-outline-variant bg-surface-container-lowest p-6">
              <h2 className="font-headline text-headline-sm">{confirm.action === "delete" ? t("operator.myBatches.deleteBatch") : confirm.action === "cancelled" ? t("operator.myBatches.cancelBatch") : confirm.action === "delivered" ? t("operator.myBatches.markBatchDelivered") : confirm.action === "edit" ? t("operator.myBatches.editOpenBatch") : t("operator.myBatches.markBatchDispatched")}</h2>
              {confirm.action === "edit" ? (
                <div className="mt-4 flex flex-col gap-3">
                  <input aria-label={t("operator.addBatch.batchTitle")} value={editValues.title} onChange={(event) => setEditValues((current) => ({ ...current, title: event.target.value }))} className="h-10 rounded border border-outline-variant px-3" />
                  <textarea aria-label={t("operator.addBatch.description")} rows={4} value={editValues.description} onChange={(event) => setEditValues((current) => ({ ...current, description: event.target.value }))} className="rounded border border-outline-variant px-3 py-2" />
                  <input aria-label={t("operator.addBatch.pricePerKgBDT")} type="number" min="0.01" step="0.01" value={editValues.pricePerKg} onChange={(event) => setEditValues((current) => ({ ...current, pricePerKg: event.target.value }))} className="h-10 rounded border border-outline-variant px-3" />
                  <input aria-label={t("operator.addBatch.deliveryChargeBDT")} type="number" min="0" step="0.01" value={editValues.deliveryCharge} onChange={(event) => setEditValues((current) => ({ ...current, deliveryCharge: event.target.value }))} className="h-10 rounded border border-outline-variant px-3" />
                  <ImageUploadField label={t("operator.addBatch.batchImage")} value={editValues.image} onChange={(url) => setEditValues((current) => ({ ...current, image: url }))} hint={t("operator.addBatch.uploadTheHarvestPhoto")} />
                </div>
              ) : null}
              {confirm.action === "cancelled" ? <p className="mt-3 font-body text-body-sm text-on-surface-variant">{t("operator.myBatches.paidOrdersWillBecomeRefundPending")}</p> : null}
              {actionError ? <p role="alert" className="mt-3 font-body text-body-sm text-error">{actionError}</p> : null}
              <div className="mt-5 flex justify-end gap-3">
                <Button variant="outline" onClick={() => { setConfirm(null); setActionError(null); }}>{t("operator.myBatches.back")}</Button>
                <Button onClick={() => void runAction()}>{confirm.action === "delete" ? t("operator.myBatches.deleteShort") : t("operator.myBatches.confirm")}</Button>
              </div>
            </div>
          </div>
        ) : null}
      </OperatorDashboardShell>
    </OperatorDashboardGuard>
  );
}
