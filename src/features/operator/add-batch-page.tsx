"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { Button, ButtonLink } from "@/components/ui/button";
import { Icon } from "@/components/ui/icons";
import { protectedApiRequest, publicApiRequest, ApiRequestError } from "@/lib/api-client";
import { BANGLADESH_DISTRICTS } from "@/lib/auth-validation";
import { ImageUploadField } from "@/components/ui/image-upload-field";
import { useAuthSession } from "@/providers/auth-provider";
import { OperatorDashboardGuard, OperatorDashboardShell } from "./operator-shell";
import { parseActiveCrops, type ActiveCrop } from "./operator-contract";
import { useToast } from "@/components/ui/toast";
import { useTranslation } from "@/i18n/use-translation";

export function AddBatchPage() {
  const { t } = useTranslation();
  const session = useAuthSession();
  const [crops, setCrops] = useState<ActiveCrop[]>([]);
  const [cropLoad, setCropLoad] = useState<"loading" | "error" | "success">("loading");
  const [created, setCreated] = useState<Record<string, unknown> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    cropId: "", title: "", description: "", image: "", district: "",
    harvestDate: "", totalKg: "", pricePerKg: "", minOrderKg: "", deliveryCharge: "",
  });

  useEffect(() => {
    const controller = new AbortController();
    publicApiRequest<unknown>("crops?includeInactive=false&limit=100", { signal: controller.signal })
      .then((value) => { setCrops(parseActiveCrops(value)); setCropLoad("success"); })
      .catch((cause) => {
        if (cause instanceof DOMException && cause.name === "AbortError") return;
        setCropLoad("error");
      });
    return () => controller.abort();
  }, []);

  const verified = session.data?.user.isVerified === true;
  const set = (key: keyof typeof form, value: string) => setForm((current) => ({ ...current, [key]: value }));
  const { toast } = useToast();

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!verified || submitting) return;
    setError(null);
    setSubmitting(true);
    try {
      const totalKg = Number(form.totalKg);
      const minOrderKg = Number(form.minOrderKg);
      const pricePerKg = Number(form.pricePerKg);
      const deliveryCharge = Number(form.deliveryCharge);
      const harvestDate = new Date(form.harvestDate);
      if (!Number.isSafeInteger(totalKg) || totalKg <= 0 ||
          !Number.isSafeInteger(minOrderKg) || minOrderKg <= 0 ||
          minOrderKg > totalKg || !Number.isFinite(pricePerKg) || pricePerKg <= 0 ||
          !Number.isFinite(deliveryCharge) || deliveryCharge < 0 ||
          !Number.isFinite(harvestDate.getTime()) || harvestDate.getTime() <= Date.now()) {
        setError(t("operator.addBatch.checkQuantitiesBDTValuesAndFutureHarvestDate"));
        return;
      }
      if (form.image.trim() === "") {
        setError(t("operator.addBatch.uploadABatchImageBeforeCreating"));
        return;
      }
      const payload = await protectedApiRequest<unknown>("batches", {
        method: "POST",
        body: {
          cropId: form.cropId,
          title: form.title.trim(),
          description: form.description.trim(),
          image: form.image.trim(),
          district: form.district,
          harvestDate: harvestDate.toISOString(),
          totalKg,
          pricePerKg,
          minOrderKg,
          deliveryCharge,
        },
      });
      if (typeof payload === "object" && payload !== null) {
        const data = payload as Record<string, unknown>;
        if (data.success === true && typeof data.data === "object" && data.data !== null) {
          setCreated((data.data as Record<string, unknown>).batch as Record<string, unknown>);
          toast({ variant: "success", title: t("operator.addBatch.harvestBatchCreated"), description: t("operator.addBatch.theServerConfirmedTheBatchWasSaved") });
        }
      }
    } catch (cause) {
      if (cause instanceof ApiRequestError) {
        setError(cause.code === "IMAGE_POLICY_NOT_CONFIGURED"
          ? t("operator.addBatch.batchImageConfigurationIsUnavailable")
          : cause.message);
      } else {
        setError(t("operator.addBatch.theBatchCouldNotBeCreated"));
      }
      toast({ variant: "error", title: t("operator.addBatch.batchCreationFailed"), description: t("operator.addBatch.pleaseVerifyYourInputsAndTryAgain") });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <OperatorDashboardGuard>
      <OperatorDashboardShell>
        <main id="main-content" className="mx-auto flex w-full max-w-[1160px] flex-1 flex-col gap-6 px-page-margin py-6 lg:px-10 lg:py-8">
          {!verified ? (
            <div className="flex items-start gap-3 rounded-md border border-tertiary/40 bg-tertiary-container p-4 text-on-tertiary-container">
              <Icon name="verified" className="mt-0.5 h-5 w-5" />
              <div>
                <h2 className="font-title text-title-md">{t("operator.addBatch.operatorVerificationPending")}</h2>
                <p className="font-body text-body-sm">{t("operator.addBatch.addBatchUnavailableUntilVerified")}</p>
              </div>
            </div>
          ) : null}

          {created ? (
            <section className="flex items-center justify-between gap-4 rounded-md border border-primary/30 bg-secondary-container p-5">
              <div className="flex items-start gap-3">
                <Icon name="check_circle" className="h-6 w-6 text-primary" />
                <div>
                  <h2 className="font-title text-title-md">{t("operator.addBatch.harvestBatchCreated")}</h2>
                  <p className="font-body text-body-sm text-on-secondary-container">{t("operator.addBatch.theServerConfirmedTheBatchWasSaved")}</p>
                </div>
              </div>
              <ButtonLink href="/dashboard/operator/my-batches">{t("operator.myBatches.viewCreatedBatch")}</ButtonLink>
            </section>
          ) : null}

          {error ? <div role="alert" className="rounded border border-outline-variant bg-tertiary-container p-4 font-body text-body-sm text-on-tertiary-container">{error}</div> : null}

          <form onSubmit={submit} className="grid grid-cols-1 items-start gap-7 lg:grid-cols-12">
            <div className="flex flex-col gap-6 rounded-md border border-outline-variant bg-surface-container-lowest p-6 sm:p-7 lg:col-span-7">
              <h2 className="font-title text-title-md">{t("operator.addBatch.cropHarvestInformation")}</h2>
              {cropLoad === "loading" ? <div className="h-10 animate-pulse rounded bg-surface-container" /> : null}
              {cropLoad === "error" ? <p className="font-body text-body-sm text-error">{t("operator.addBatch.activeCropsCouldNotBeLoaded")}</p> : null}
              <label className="flex flex-col gap-1.5 font-label text-label-md">
                {t("operator.addBatch.activeCrop")}
                <select required value={form.cropId} onChange={(event) => set("cropId", event.target.value)} className="h-11 rounded border border-outline-variant bg-surface px-3 font-body text-body-md">
                  <option value="">​{t("operator.addBatch.selectCrop")}</option>
                  {crops.map((crop) => <option key={crop._id} value={crop._id}>{crop.name}</option>)}
                </select>
              </label>
              <label className="flex flex-col gap-1.5 font-label text-label-md">
                {t("operator.addBatch.batchTitle")}
                <input required value={form.title} onChange={(event) => set("title", event.target.value)} className="h-11 rounded border border-outline-variant bg-surface px-3 font-body text-body-md" />
              </label>
              <label className="flex flex-col gap-1.5 font-label text-label-md">
                {t("operator.addBatch.description")}
                <textarea required rows={5} value={form.description} onChange={(event) => set("description", event.target.value)} className="rounded border border-outline-variant bg-surface px-3 py-2 font-body text-body-md" />
              </label>
              <ImageUploadField
                label={t("operator.addBatch.batchImage")}
                value={form.image}
                onChange={(url) => set("image", url)}
                required
                hint={t("operator.addBatch.uploadTheHarvestPhoto")}
              />
            </div>

            <div className="flex flex-col gap-5 rounded-md border border-outline-variant bg-surface-container-lowest p-6 lg:col-span-5">
              <h2 className="font-title text-title-md">{t("operator.addBatch.harvestPricing")}</h2>
              <label className="flex flex-col gap-1.5 font-label text-label-md">{t("operator.addBatch.district")}
                <select required value={form.district} onChange={(event) => set("district", event.target.value)} className="h-11 rounded border border-outline-variant bg-surface px-3">
                  <option value="">​{t("operator.addBatch.selectDistrict")}</option>
                  {BANGLADESH_DISTRICTS.map((district) => <option key={district} value={district}>{district}</option>)}
                </select>
              </label>
              <label className="flex flex-col gap-1.5 font-label text-label-md">{t("operator.addBatch.harvestDate")}
                <input required type="datetime-local" value={form.harvestDate} onChange={(event) => set("harvestDate", event.target.value)} className="h-11 rounded border border-outline-variant bg-surface px-3" />
              </label>
              <label className="flex flex-col gap-1.5 font-label text-label-md">{t("operator.addBatch.totalKg")}
                <input required type="number" min="1" step="1" value={form.totalKg} onChange={(event) => set("totalKg", event.target.value)} className="h-11 rounded border border-outline-variant bg-surface px-3" />
              </label>
              <label className="flex flex-col gap-1.5 font-label text-label-md">{t("operator.addBatch.pricePerKgBDT")}
                <input required type="number" min="0.01" step="0.01" value={form.pricePerKg} onChange={(event) => set("pricePerKg", event.target.value)} className="h-11 rounded border border-outline-variant bg-surface px-3" />
              </label>
              <label className="flex flex-col gap-1.5 font-label text-label-md">{t("operator.addBatch.minimumOrder")}
                <input required type="number" min="1" step="1" value={form.minOrderKg} onChange={(event) => set("minOrderKg", event.target.value)} className="h-11 rounded border border-outline-variant bg-surface px-3" />
              </label>
              <label className="flex flex-col gap-1.5 font-label text-label-md">{t("operator.addBatch.deliveryChargeBDT")}
                <input required type="number" min="0" step="0.01" value={form.deliveryCharge} onChange={(event) => set("deliveryCharge", event.target.value)} className="h-11 rounded border border-outline-variant bg-surface px-3" />
              </label>
              <Button type="submit" fullWidth disabled={!verified || submitting}>
                {submitting ? t("operator.addBatch.creatingBatch") : t("operator.addBatch.createHarvestBatch")}
              </Button>
              <Link href="/dashboard/operator/my-batches" className="text-center font-label text-label-md text-primary">{t("operator.addBatch.cancelAndReturn")}</Link>
            </div>
          </form>
        </main>
      </OperatorDashboardShell>
    </OperatorDashboardGuard>
  );
}
