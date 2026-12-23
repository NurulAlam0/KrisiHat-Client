"use client";

import Link from "next/link";
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { FormEvent, ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { Icon } from "@/components/ui/icons";
import { NotFoundIllustrationDesktop, NotFoundIllustrationMobile } from "@/components/shared/not-found-illustrations";
import { PublicNavbar } from "@/components/layout/public-navbar";
import { SiteFooter } from "@/components/layout/site-footer";
import { cn } from "@/lib/cn";
import { ApiRequestError, protectedApiRequest, publicApiRequest } from "@/lib/api-client";
import { getSafeReturnUrl } from "@/lib/auth-route";
import { BANGLADESH_DISTRICTS } from "@/lib/auth-validation";
import { useAuthSession } from "@/providers/auth-provider";
import { useToast } from "@/components/ui/toast";
import {
  BUYER_ORDERS_UPDATED_EVENT,
  buyerOrderRequestOptions,
  createBuyerOrderAttempt,
  getBuyerOrderRequestFailure,
  isValidB4BuyerPhone,
  parseBuyerOrderCreateResponse,
  type BuyerOrder,
  type BuyerOrderCreateAttempt,
} from "@/features/orders/order-contract";
import {
  checkoutRequestOptions,
  getCheckoutFailure,
  parseCheckoutPaymentResponse,
} from "@/features/payments/payment-contract";
import {
  getBatchOrderBlockReason,
  parseBatchDetailResponse,
  validateOrderQuantity,
  type BatchOrderBlockReason,
} from "./catalog";
import { BatchImage } from "./batch-image";
import {
  formatAvailableKg,
  formatBdt,
  formatHarvestDate,
  formatPricePerKg,
} from "./batch-display";
import type { BatchSummary } from "./types";
import { useDialogFocus } from "./use-dialog-focus";

type DetailState =
  | { readonly status: "loading" }
  | { readonly status: "not-found" }
  | { readonly status: "error" }
  | { readonly status: "success"; readonly batch: BatchSummary };

interface BuyerProfile {
  readonly name: string;
  readonly email: string;
  readonly phone?: string | null;
  readonly district?: string | null;
  readonly address?: string | null;
}

function isAbortError(error: unknown): boolean {
  return error instanceof DOMException && error.name === "AbortError";
}

function isKnownDistrict(value: string | null | undefined): value is string {
  return value !== undefined && value !== null && BANGLADESH_DISTRICTS.some(
    (district) => district === value,
  );
}

function blockReasonText(reason: BatchOrderBlockReason): string {
  switch (reason) {
    case "not-open":
      return "This batch is no longer open for pre-order.";
    case "sold-out":
      return "This batch has sold out.";
    case "past-harvest":
      return "The harvest date has passed. Ordering is closed.";
    case "below-minimum":
      return "The remaining quantity is below the minimum order.";
  }
}

function statusLabel(batch: BatchSummary, reason: BatchOrderBlockReason | null) {
  if (reason === "sold-out") return "Sold Out";
  if (reason === "past-harvest") return "Ordering Closed";
  if (batch.status !== "open") return "Batch Not Open";
  return "Open for Pre-order";
}

function unavailableActionLabel(batch: BatchSummary, reason: BatchOrderBlockReason) {
  if (reason === "below-minimum") return "Insufficient Stock";
  return statusLabel(batch, reason);
}

function statusVariant(
  batch: BatchSummary,
  reason: BatchOrderBlockReason | null,
): "success" | "neutral" | "tertiary" {
  if (reason === "sold-out" || reason === "past-harvest" || batch.status !== "open") {
    return "neutral";
  }
  if (reason === "below-minimum") return "tertiary";
  return "success";
}

function DetailLoading() {
  return (
    <main id="main-content" className="mx-auto w-full max-w-[1280px] flex-1 px-page-margin py-6 md:px-8 md:py-10">
      <div className="mb-6 h-5 w-56 animate-pulse rounded-sm bg-surface-container motion-reduce:animate-none" />
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        <div className="aspect-[4/3] animate-pulse rounded-md bg-surface-container motion-reduce:animate-none lg:col-span-7" />
        <div className="flex flex-col gap-5 rounded-md border border-outline-variant bg-surface-container-lowest p-6 lg:col-span-5 lg:p-8">
          <div className="h-4 w-32 animate-pulse rounded-sm bg-surface-container motion-reduce:animate-none" />
          <div className="h-16 w-3/4 animate-pulse rounded-sm bg-surface-container-high motion-reduce:animate-none" />
          <div className="h-10 w-1/2 animate-pulse rounded-sm bg-surface-container motion-reduce:animate-none" />
          <div className="h-24 animate-pulse rounded-sm bg-surface-container motion-reduce:animate-none" />
          <div className="h-12 animate-pulse rounded-sm bg-surface-container motion-reduce:animate-none" />
        </div>
      </div>
    </main>
  );
}

export function BatchDetailFallback() {
  return (
    <div className="flex min-h-screen flex-col">
      <div
        aria-hidden="true"
        className="h-16 border-b border-outline-variant bg-surface-container-lowest"
      />
      <DetailLoading />
      <SiteFooter />
    </div>
  );
}

function BatchDetailLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col">
      <Suspense
        fallback={
          <div
            aria-hidden="true"
            className="h-16 border-b border-outline-variant bg-surface-container-lowest"
          />
        }
      >
        <PublicNavbar />
      </Suspense>
      {children}
      <SiteFooter />
    </div>
  );
}

function BatchNotFound() {
  return (
    <main
      id="main-content"
      className="mx-auto flex w-full max-w-[1040px] flex-1 flex-col items-center gap-5 px-page-margin py-8 text-center md:gap-8 md:px-8 md:py-16"
    >
      <div className="flex w-full items-center justify-center rounded-md border border-outline-variant bg-surface-container-lowest p-3 md:max-w-[440px] md:p-6">
        <NotFoundIllustrationDesktop />
        <NotFoundIllustrationMobile />
      </div>
      <div className="flex max-w-xl flex-col items-center gap-2 md:gap-3">
        <span className="rounded-full bg-tertiary-container px-3 py-1 font-mono text-label-sm text-on-tertiary-container">
          HARVEST NOT FOUND
        </span>
        <h1 className="font-headline text-headline-md text-on-surface md:text-headline-lg">
          This harvest isn&apos;t available.
        </h1>
        <p className="font-body text-body-sm text-on-surface-variant md:text-body-md">
          The batch may have been removed or is no longer publicly available.
        </p>
      </div>
      <div className="flex w-full flex-col gap-3 md:w-auto md:flex-row">
        <ButtonLink href="/batches" className="w-full md:w-auto">
          Explore Harvests
        </ButtonLink>
        <ButtonLink href="/" variant="neutral" className="w-full md:w-auto">
          Back to Home
        </ButtonLink>
      </div>
    </main>
  );
}

function DetailError({ onRetry }: { onRetry: () => void }) {
  return (
    <main
      id="main-content"
      className="mx-auto flex w-full max-w-[1040px] flex-1 flex-col items-center justify-center gap-4 px-page-margin py-16 text-center md:px-8"
    >
      <div className="flex h-14 w-14 items-center justify-center rounded-full bg-tertiary-container text-on-tertiary-container">
        <Icon name="error_outline" className="h-7 w-7" />
      </div>
      <h1 className="font-headline text-headline-md text-on-surface">
        We couldn&apos;t load this harvest
      </h1>
      <p className="max-w-md font-body text-body-sm text-on-surface-variant">
        The harvest details are temporarily unavailable. Please try again.
      </p>
      <div className="flex w-full flex-col gap-3 md:w-auto md:flex-row">
        <Button onClick={onRetry}>
          <Icon name="refresh" className="h-[18px] w-[18px]" />
          Try Again
        </Button>
        <ButtonLink href="/batches" variant="neutral">
          View All Harvests
        </ButtonLink>
      </div>
    </main>
  );
}

function OrderNotice({
  reason,
  restricted,
}: {
  reason: BatchOrderBlockReason | null;
  restricted: boolean;
}) {
  if (reason === null && !restricted) return null;
  const message = restricted
    ? "Only buyers can place orders."
    : reason
      ? blockReasonText(reason)
      : "Ordering is unavailable.";

  return (
    <div
      role="status"
      className="flex items-start gap-2.5 rounded border border-outline-variant bg-tertiary-container p-3.5 text-on-tertiary-container"
    >
      <Icon name="info" className="mt-0.5 h-5 w-5 shrink-0" />
      <p className="font-body text-body-sm">{message}</p>
    </div>
  );
}

function PreorderDialog({
  batch,
  buyer,
  onClose,
}: {
  batch: BatchSummary;
  buyer: BuyerProfile;
  onClose: () => void;
}) {
  const [quantity, setQuantity] = useState(String(batch.minOrderKg));
  const [phone, setPhone] = useState(buyer.phone ?? "");
  const [district, setDistrict] = useState(
    isKnownDistrict(buyer.district) ? buyer.district : "",
  );
  const [address, setAddress] = useState(buyer.address ?? "");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submission, setSubmission] = useState<
    | { readonly status: "idle" }
    | { readonly status: "submitting" }
    | { readonly status: "uncertain"; readonly message: string }
    | { readonly status: "payment-unavailable"; readonly order: BuyerOrder; readonly message: string }
    | { readonly status: "success"; readonly order: BuyerOrder }
  >({ status: "idle" });
  const attemptRef = useRef<BuyerOrderCreateAttempt | null>(null);
  const submissionInFlightRef = useRef(false);
  const { toast } = useToast();

  const quantityNumber = Number(quantity);
  const quantityIsNumber = quantity.trim() !== "" && Number.isSafeInteger(quantityNumber);
  const quantityError = validateOrderQuantity(quantity, batch);
  const requestLocked =
    submission.status === "submitting" || submission.status === "uncertain";
  const closeDialog = useCallback(() => {
    if (!requestLocked) onClose();
  }, [onClose, requestLocked]);
  const dialogRef = useDialogFocus<HTMLDivElement>(true, closeDialog);
  const subtotal =
    quantityIsNumber && quantityNumber >= 0
      ? quantityNumber * batch.pricePerKg
      : null;
  const total = subtotal === null ? null : subtotal + batch.deliveryCharge;

  const adjustQuantity = (delta: number) => {
    const current = Number(quantity);
    const base = Number.isSafeInteger(current) ? current : batch.minOrderKg;
    const next = Math.min(
      batch.availableKg,
      Math.max(batch.minOrderKg, base + delta),
    );
    setQuantity(String(next));
    setFieldErrors({});
    setFormError(null);
  };

  const sendOrder = async () => {
    if (
      submissionInFlightRef.current ||
      submission.status === "submitting" ||
      submission.status === "success"
    ) {
      return;
    }
    const errors: Record<string, string> = {};
    if (quantityError) errors.quantity = quantityError;
    if (!isValidB4BuyerPhone(phone)) {
      errors.phone = "Enter a valid Bangladesh mobile number beginning with 013–019.";
    }
    if (!isKnownDistrict(district)) {
      errors.district = "Select one of the 64 Bangladesh districts.";
    }
    if (address.trim().length < 1 || address.trim().length > 500) {
      errors.address = "Delivery address must contain 1 to 500 characters.";
    }
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    let attempt = attemptRef.current;
    if (!attempt) {
      if (typeof crypto === "undefined" || typeof crypto.randomUUID !== "function") {
        setFormError("Secure order submission is unavailable in this browser.");
        return;
      }
      attempt = createBuyerOrderAttempt(crypto.randomUUID(), {
        batchId: batch._id,
        quantityKg: quantityNumber,
        buyerPhone: phone.trim(),
        deliveryAddress: address.trim(),
        deliveryDistrict: district,
      });
      attemptRef.current = attempt;
    }

    setFormError(null);
    submissionInFlightRef.current = true;
    setSubmission({ status: "submitting" });
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 30_000);
    try {
      const payload = await protectedApiRequest<unknown>(
        "orders",
        { ...buyerOrderRequestOptions(attempt), signal: controller.signal },
      );
      const order = parseBuyerOrderCreateResponse(payload);
      window.dispatchEvent(new Event(BUYER_ORDERS_UPDATED_EVENT));
      attemptRef.current = null;
      toast({ variant: "success", title: "Order placed", description: `Pre-order for ${batch.title} created successfully.` });

      try {
        const checkoutPayload = await protectedApiRequest<unknown>(
          `orders/${encodeURIComponent(order._id)}/checkout-session`,
          checkoutRequestOptions(),
        );
        const checkout = parseCheckoutPaymentResponse(checkoutPayload);
        window.location.assign(checkout.payment.checkoutUrl);
      } catch (checkoutError) {
        const checkoutFailure = getCheckoutFailure(checkoutError);
        toast({ variant: "error", title: "Checkout failed", description: checkoutFailure.message });
        setSubmission({
          status: "payment-unavailable",
          order,
          message: checkoutFailure.message,
        });
      }
    } catch (error) {
      const failure = getBuyerOrderRequestFailure(error);
      toast({ variant: "error", title: "Order failed", description: failure.message ?? "Unable to place pre-order." });
      if (failure.retrySameRequest) {
        setSubmission({ status: "uncertain", message: failure.message });
      } else {
        attemptRef.current = null;
        setSubmission({ status: "idle" });
        setFormError(failure.message);
      }
    } finally {
      window.clearTimeout(timeout);
      submissionInFlightRef.current = false;
    }
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void sendOrder();
  };

  const retryCheckout = async (order: BuyerOrder) => {
    if (submissionInFlightRef.current) return;
    submissionInFlightRef.current = true;
    setSubmission({ status: "submitting" });
    try {
      const checkoutPayload = await protectedApiRequest<unknown>(
        `orders/${encodeURIComponent(order._id)}/checkout-session`,
        checkoutRequestOptions(),
      );
      const checkout = parseCheckoutPaymentResponse(checkoutPayload);
      window.location.assign(checkout.payment.checkoutUrl);
    } catch (checkoutError) {
      const failure = getCheckoutFailure(checkoutError);
      toast({ variant: "error", title: "Checkout failed", description: failure.message });
      setSubmission({
        status: "payment-unavailable",
        order,
        message: failure.message,
      });
    } finally {
      submissionInFlightRef.current = false;
    }
  };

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
        aria-labelledby="preorder-dialog-title"
        className="max-h-[92vh] w-full overflow-y-auto rounded-t-xl border-t border-outline-variant bg-surface-container-lowest p-5 md:h-full md:max-h-full md:max-w-lg md:rounded-none md:rounded-l-md md:border-l md:border-t-0 md:p-8"
      >
        <div className="mb-5 flex items-start justify-between gap-4 border-b border-outline-variant pb-4">
          <div>
            <span className="font-label text-label-sm uppercase text-secondary">
              Harvest Pre-order
            </span>
            <h2
              id="preorder-dialog-title"
              className="font-headline text-headline-sm text-on-surface"
            >
              {batch.title}
            </h2>
          </div>
          <button
            type="button"
            aria-label="Close pre-order form"
            onClick={closeDialog}
            disabled={requestLocked}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded border border-outline-variant disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Icon name="close" className="h-5 w-5" />
          </button>
        </div>

        {submission.status === "payment-unavailable" ? (
          <section className="flex flex-col items-center gap-4 py-8 text-center">
            <span className="flex h-14 w-14 items-center justify-center rounded-full bg-tertiary-container text-on-tertiary-container">
              <Icon name="payments" className="h-7 w-7" />
            </span>
            <h3 className="font-headline text-headline-sm text-on-surface">
              Checkout is unavailable
            </h3>
            <p className="max-w-sm font-body text-body-sm text-on-surface-variant">
              {submission.message}
            </p>
            <dl className="w-full rounded border border-outline-variant bg-surface-container-low p-4 text-left font-body text-body-sm">
              <div className="flex justify-between gap-4 py-1">
                <dt className="text-on-surface-variant">Order reference</dt>
                <dd className="font-mono text-mono-sm text-on-surface">
                  {submission.order.orderRef ?? "Reference unavailable"}
                </dd>
              </div>
              <div className="flex justify-between gap-4 py-1">
                <dt className="text-on-surface-variant">Order total</dt>
                <dd className="font-bold tabular-nums text-on-surface">
                  {formatBdt(submission.order.totalAmount)}
                </dd>
              </div>
            </dl>
            <div className="flex w-full flex-col gap-3 sm:flex-row">
              <Button
                fullWidth
                onClick={() => void retryCheckout(submission.order)}
              >
                Retry Checkout
              </Button>
              <ButtonLink href="/dashboard/user/orders" variant="neutral" fullWidth>
                View My Orders
              </ButtonLink>
            </div>
          </section>
        ) : submission.status === "success" ? (
          <section className="flex flex-col items-center gap-4 py-8 text-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-secondary-container text-on-secondary-container">
            <Icon name="check_circle" className="h-7 w-7" />
          </span>
          <h3 className="font-headline text-headline-sm text-on-surface">
            Your order was created
          </h3>
          <p className="max-w-sm font-body text-body-sm text-on-surface-variant">
            The server confirmed this pre-order. Payment has not been processed.
          </p>
          <dl className="w-full rounded border border-outline-variant bg-surface-container-low p-4 text-left font-body text-body-sm">
            <div className="flex justify-between gap-4 py-1">
              <dt className="text-on-surface-variant">Order reference</dt>
              <dd className="font-mono text-mono-sm text-on-surface">
                {submission.order.orderRef ?? "Reference unavailable"}
              </dd>
            </div>
            <div className="flex justify-between gap-4 py-1">
              <dt className="text-on-surface-variant">Quantity</dt>
              <dd className="tabular-nums text-on-surface">
                {formatAvailableKg(submission.order.quantityKg)}
              </dd>
            </div>
            <div className="flex justify-between gap-4 py-1">
              <dt className="text-on-surface-variant">Order total</dt>
              <dd className="font-bold tabular-nums text-on-surface">
                {formatBdt(submission.order.totalAmount)}
              </dd>
            </div>
            <div className="flex justify-between gap-4 py-1">
              <dt className="text-on-surface-variant">Order status</dt>
              <dd className="font-bold text-on-surface">
                {submission.order.status.charAt(0).toUpperCase() +
                  submission.order.status.slice(1)}
                {" · "}
                {submission.order.paymentStatus === "refund_pending"
                  ? "Refund Pending"
                  : submission.order.paymentStatus.charAt(0).toUpperCase() +
                    submission.order.paymentStatus.slice(1)}
              </dd>
            </div>
          </dl>
          <div className="flex w-full flex-col gap-3 sm:flex-row">
            <ButtonLink href="/dashboard/user/orders" fullWidth>
              View My Orders
            </ButtonLink>
            <Button variant="neutral" fullWidth onClick={onClose}>
              Close
            </Button>
          </div>
          <p className="font-body text-body-sm text-on-surface-variant">
            No payment attempt or checkout session was created.
          </p>
          </section>
        ) : (
        <form onSubmit={handleSubmit} className="flex flex-col gap-5">
          <section aria-labelledby="buyer-information-title" className="flex flex-col gap-3">
            <h3
              id="buyer-information-title"
              className="font-title text-title-md text-on-surface"
            >
              Buyer Information
            </h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="font-label text-label-sm text-on-surface-variant">
                Full Name
                <input
                  type="text"
                  value={buyer.name}
                  readOnly
                  className="mt-1 w-full rounded border border-outline-variant bg-surface-container-low px-3 py-2 font-body text-body-sm text-on-surface"
                />
              </label>
              <label className="font-label text-label-sm text-on-surface-variant">
                Email
                <input
                  type="email"
                  value={buyer.email}
                  readOnly
                  className="mt-1 w-full rounded border border-outline-variant bg-surface-container-low px-3 py-2 font-body text-body-sm text-on-surface"
                />
              </label>
            </div>
            <label
              htmlFor="buyer-phone"
              className="font-label text-label-sm text-on-surface"
            >
              Phone Number
              <input
                id="buyer-phone"
                type="tel"
                value={phone}
                onChange={(event) => {
                  setPhone(event.currentTarget.value);
                  setFieldErrors({});
                  setFormError(null);
                }}
                placeholder="017XXXXXXXX"
                disabled={requestLocked}
                aria-invalid={Boolean(fieldErrors.phone)}
                aria-describedby={fieldErrors.phone ? "buyer-phone-error" : undefined}
                className="mt-1 w-full rounded border border-outline-variant bg-surface px-3 py-2 font-body text-body-sm text-on-surface disabled:opacity-70"
              />
              {fieldErrors.phone ? (
              <span id="buyer-phone-error" role="alert" className="mt-1 block font-body text-body-sm text-error">
                {fieldErrors.phone}
              </span>
              ) : null}
            </label>
            <label
              htmlFor="buyer-district"
              className="font-label text-label-sm text-on-surface"
            >
              Delivery District
              <select
                id="buyer-district"
                value={district}
                onChange={(event) => {
                  setDistrict(event.currentTarget.value);
                  setFieldErrors({});
                  setFormError(null);
                }}
                disabled={requestLocked}
                aria-invalid={Boolean(fieldErrors.district)}
                aria-describedby={fieldErrors.district ? "buyer-district-error" : undefined}
                className="mt-1 w-full rounded border border-outline-variant bg-surface px-3 py-2 font-body text-body-sm text-on-surface disabled:opacity-70"
              >
                <option value="">Select a district</option>
                {BANGLADESH_DISTRICTS.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
              {fieldErrors.district ? (
                <span id="buyer-district-error" role="alert" className="mt-1 block font-body text-body-sm text-error">
                  {fieldErrors.district}
                </span>
              ) : null}
            </label>
            <label
              htmlFor="buyer-address"
              className="font-label text-label-sm text-on-surface"
            >
              Delivery Address
              <textarea
                id="buyer-address"
                rows={2}
                value={address}
                onChange={(event) => {
                  setAddress(event.currentTarget.value);
                  setFieldErrors({});
                  setFormError(null);
                }}
                placeholder="House, road, area..."
                maxLength={500}
                disabled={requestLocked}
                aria-invalid={Boolean(fieldErrors.address)}
                aria-describedby={fieldErrors.address ? "buyer-address-error" : undefined}
                className="mt-1 w-full resize-y rounded border border-outline-variant bg-surface px-3 py-2 font-body text-body-sm text-on-surface disabled:opacity-70"
              />
              {fieldErrors.address ? (
                <span id="buyer-address-error" role="alert" className="mt-1 block font-body text-body-sm text-error">
                  {fieldErrors.address}
                </span>
              ) : null}
            </label>
          </section>

          <section
            aria-labelledby="quantity-title"
            className="rounded border border-outline-variant bg-surface-container-low p-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 id="quantity-title" className="font-title text-title-md text-on-surface">
                Select Quantity (kg)
              </h3>
              <span className="font-body text-body-sm tabular-nums text-on-surface-variant">
                Min: {batch.minOrderKg} kg · Max: {formatAvailableKg(batch.availableKg)}
              </span>
            </div>
            <div className="mt-3 flex items-center gap-3">
              <button
                type="button"
                aria-label="Decrease quantity"
                onClick={() => adjustQuantity(-1)}
                disabled={requestLocked || quantityNumber <= batch.minOrderKg}
                className="flex h-11 w-11 items-center justify-center rounded border border-outline-variant bg-surface-container-lowest font-title text-title-lg disabled:opacity-50"
              >
                −
              </button>
              <label className="sr-only" htmlFor="order-quantity">
                Quantity in kilograms
              </label>
              <input
                id="order-quantity"
                type="number"
                min={batch.minOrderKg}
                max={batch.availableKg}
                step={1}
                value={quantity}
                onChange={(event) => {
                  setQuantity(event.currentTarget.value);
                  setFieldErrors({});
                  setFormError(null);
                }}
                disabled={requestLocked}
                aria-invalid={Boolean(fieldErrors.quantity || quantityError)}
                aria-describedby={
                  fieldErrors.quantity || quantityError ? "order-quantity-error" : undefined
                }
                className="w-24 rounded border border-outline-variant bg-surface-container-lowest px-2 py-2 text-center font-title text-title-lg tabular-nums text-on-surface disabled:opacity-70"
              />
              <button
                type="button"
                aria-label="Increase quantity"
                onClick={() => adjustQuantity(1)}
                disabled={requestLocked || quantityNumber >= batch.availableKg}
                className="flex h-11 w-11 items-center justify-center rounded border border-outline-variant bg-surface-container-lowest font-title text-title-lg disabled:opacity-50"
              >
                +
              </button>
              <span className="font-body text-body-sm text-on-surface-variant">kg</span>
            </div>
            {fieldErrors.quantity || quantityError ? (
              <p id="order-quantity-error" role="alert" className="mt-2 font-body text-body-sm text-error">
                {fieldErrors.quantity ?? quantityError}
              </p>
            ) : null}
          </section>

          <section
            aria-labelledby="order-summary-title"
            className="flex flex-col gap-2 rounded border border-outline-variant bg-surface p-4 font-body text-body-sm"
          >
            <h3
              id="order-summary-title"
              className="border-b border-outline-variant pb-2 font-title text-title-md text-on-surface"
            >
              Order Summary
            </h3>
            <div className="flex items-center justify-between gap-4">
              <span className="text-on-surface-variant">Quantity</span>
              <span className="tabular-nums text-on-surface">
                {quantityIsNumber ? `${quantityNumber} kg` : "—"}
              </span>
            </div>
            <div className="flex items-center justify-between gap-4">
              <span className="text-on-surface-variant">Price per kg</span>
              <span className="tabular-nums text-on-surface">
                {formatPricePerKg(batch.pricePerKg)}
              </span>
            </div>
            <div className="flex items-center justify-between gap-4">
              <span className="text-on-surface-variant">Subtotal</span>
              <span className="tabular-nums text-on-surface">
                {subtotal === null ? "—" : formatBdt(subtotal)}
              </span>
            </div>
            <div className="flex items-center justify-between gap-4">
              <span className="text-on-surface-variant">Delivery charge</span>
              <span className="tabular-nums text-on-surface">
                {formatBdt(batch.deliveryCharge)}
              </span>
            </div>
            <div className="flex items-center justify-between gap-4 border-t border-outline-variant pt-2">
              <span className="font-title text-title-md text-on-surface">
                Total Amount
              </span>
              <span className="font-title text-title-lg tabular-nums text-primary">
                {total === null ? "—" : formatBdt(total)}
              </span>
            </div>
          </section>

          <div className="mt-auto flex flex-col gap-2.5">
            {formError ? (
              <p role="alert" className="rounded border border-outline-variant bg-tertiary-container p-3 font-body text-body-sm text-on-tertiary-container">
                {formError}
              </p>
            ) : null}
            {submission.status === "uncertain" ? (
              <div role="alert" className="rounded border border-outline-variant bg-tertiary-container p-3 font-body text-body-sm text-on-tertiary-container">
                <p>{submission.message}</p>
                <Button
                  fullWidth
                  className="mt-3"
                  onClick={() => void sendOrder()}
                >
                  Retry Same Order
                </Button>
              </div>
            ) : (
              <Button
                type="submit"
                fullWidth
                disabled={submission.status === "submitting"}
              >
                {submission.status === "submitting" ? "Submitting Order…" : "Place Pre-order"}
              </Button>
            )}
            <p className="rounded border border-outline-variant bg-surface-container-low p-3 font-body text-body-sm text-on-surface-variant">
              Your order will be created as pending and unpaid. Payment is not part of this step.
            </p>
          </div>
        </form>
        )}
      </div>
    </div>
  );
}

function DetailContent({
  batch,
  requestedId,
}: {
  batch: BatchSummary;
  requestedId: string;
}) {
  const session = useAuthSession();
  const buyer = session.data?.user;
  const isBuyer = buyer?.role === "user";
  const orderBlockReason = useMemo(
    () => getBatchOrderBlockReason(batch),
    [batch],
  );
  const canOpenPreorder =
    !session.isPending && isBuyer && orderBlockReason === null;
  const [dialogOpen, setDialogOpen] = useState(false);
  const closeDialog = useCallback(() => setDialogOpen(false), []);
  const returnTo =
    getSafeReturnUrl(`/batches/${encodeURIComponent(requestedId)}`) ?? "/batches";
  const signInHref = `/login?returnTo=${encodeURIComponent(returnTo)}`;
  const availablePercent = Math.min(
    100,
    Math.max(0, (batch.availableKg / batch.totalKg) * 100),
  );
  const restricted = Boolean(buyer && !isBuyer);

  return (
    <>
      <main id="main-content" className="flex-1">
        <div className="mx-auto max-w-[1280px] px-page-margin pt-4 md:px-8 md:pt-6">
          <nav
            aria-label="Breadcrumb"
            className="flex flex-wrap items-center gap-2 font-body text-body-sm text-on-surface-variant"
          >
            <Link href="/" className="hover:text-primary">
              Home
            </Link>
            <span aria-hidden="true">/</span>
            <Link href="/batches" className="hover:text-primary">
              Harvest Batches
            </Link>
            <span aria-hidden="true">/</span>
            <Link
              href={`/batches?category=${encodeURIComponent(batch.category)}`}
              className="hover:text-primary"
            >
              {batch.category}
            </Link>
            <span aria-hidden="true">/</span>
            <span aria-current="page" className="font-bold text-on-surface">
              {batch.cropName}
            </span>
          </nav>
        </div>

        <section className="mx-auto max-w-[1280px] px-page-margin pb-10 pt-5 md:px-8 md:pb-14 md:pt-6">
          <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12 lg:gap-10">
            <div className="overflow-hidden border-y border-outline-variant bg-surface-container md:rounded-md md:border lg:col-span-7">
              <div className="-mx-page-margin aspect-[4/3] md:mx-0">
                <BatchImage
                  src={batch.image}
                  alt={`${batch.cropName} harvest in ${batch.district}`}
                  className="block h-full w-full object-cover"
                />
              </div>
            </div>

            <div className="flex flex-col gap-5 rounded-md border border-outline-variant bg-surface-container-lowest p-5 md:p-6 lg:col-span-5 lg:p-8">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="font-label text-label-sm uppercase tracking-wider text-secondary">
                  {batch.category} · {batch.district}
                </span>
                <Badge
                  variant={statusVariant(batch, orderBlockReason)}
                  dot={orderBlockReason === null}
                >
                  {statusLabel(batch, orderBlockReason)}
                </Badge>
              </div>

              <div className="flex flex-col gap-1.5">
                <h1 className="text-balance font-headline text-headline-lg-mobile text-on-surface md:text-headline-lg">
                  {batch.title}
                </h1>
                <p className="font-body text-body-md text-on-surface-variant">
                  {batch.cropName} · {batch.farmName}
                </p>
              </div>

              <div className="flex flex-wrap items-baseline justify-between gap-3 border-t border-outline-variant pt-4">
                <div className="flex items-baseline gap-1.5">
                  <span className="font-display text-headline-md tabular-nums text-primary md:text-headline-lg">
                    {formatPricePerKg(batch.pricePerKg)}
                  </span>
                  <span className="font-body text-body-md text-on-surface-variant">
                    / kg
                  </span>
                </div>
                <span className="font-body text-body-sm tabular-nums text-on-surface-variant">
                  Delivery: {formatBdt(batch.deliveryCharge)} per order
                </span>
              </div>

              <div className="flex flex-col gap-2.5 rounded border border-outline-variant bg-surface-container-low p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-label text-label-md text-on-surface">
                    Batch Availability
                  </span>
                  <span className="font-body text-body-sm font-bold tabular-nums text-primary">
                    {formatAvailableKg(batch.availableKg)} available of{" "}
                    {formatAvailableKg(batch.totalKg)}
                  </span>
                </div>
                <div
                  role="progressbar"
                  aria-label={`${batch.availableKg} of ${batch.totalKg} kilograms available`}
                  aria-valuemin={0}
                  aria-valuemax={batch.totalKg}
                  aria-valuenow={batch.availableKg}
                  className="h-2 w-full overflow-hidden rounded-full bg-surface-container"
                >
                  <div
                    className={cn(
                      "h-full rounded-full transition-[width] duration-surface-enter",
                      batch.availableKg === 0 ? "bg-outline" : "bg-secondary",
                    )}
                    style={{ width: `${availablePercent}%` }}
                  />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1 font-body text-body-sm text-on-surface-variant">
                  <span>
                    Expected Harvest:{" "}
                    <strong className="text-on-surface">
                      {formatHarvestDate(batch.harvestDate)}
                    </strong>
                  </span>
                  <span>
                    Min order:{" "}
                    <strong className="tabular-nums text-on-surface">
                      {formatAvailableKg(batch.minOrderKg)}
                    </strong>
                  </span>
                </div>
              </div>

              <OrderNotice
                reason={orderBlockReason}
                restricted={restricted}
              />

              <div className="hidden flex-col gap-3 pt-1 sm:flex-row md:flex">
                {session.isPending ? (
                  <Button fullWidth disabled>
                    Checking account…
                  </Button>
                ) : orderBlockReason !== null ? (
                  <Button fullWidth disabled>
                    {unavailableActionLabel(batch, orderBlockReason)}
                  </Button>
                ) : isBuyer ? (
                  <Button fullWidth onClick={() => setDialogOpen(true)}>
                    Pre-order Now
                    <Icon name="arrow_forward" className="h-[18px] w-[18px]" />
                  </Button>
                ) : buyer ? (
                  <Button fullWidth disabled>
                    Ordering Restricted
                  </Button>
                ) : (
                  <ButtonLink href={signInHref} fullWidth>
                    Sign in to Pre-order
                    <Icon name="arrow_forward" className="h-[18px] w-[18px]" />
                  </ButtonLink>
                )}
              </div>

              <div className="grid grid-cols-1 gap-2.5 border-t border-outline-variant pt-4">
                <p className="flex items-center gap-2.5 font-body text-body-sm text-on-surface-variant">
                  <Icon name="agriculture" className="h-[18px] w-[18px] text-secondary" />
                  <span>
                    <strong className="text-on-surface">Direct Farm Sourcing</strong> —{" "}
                    {batch.farmName}.
                  </span>
                </p>
                <p className="flex items-center gap-2.5 font-body text-body-sm text-on-surface-variant">
                  <Icon name="payments" className="h-[18px] w-[18px] text-secondary" />
                  <span>
                    <strong className="text-on-surface">Transparent Pricing</strong> —{" "}
                    price and delivery charge shown before ordering.
                  </span>
                </p>
                <p className="flex items-center gap-2.5 font-body text-body-sm text-on-surface-variant">
                  <Icon name="local_shipping" className="h-[18px] w-[18px] text-secondary" />
                  <span>
                    <strong className="text-on-surface">Harvest-Based Fulfilment</strong> —{" "}
                    {formatHarvestDate(batch.harvestDate)}.
                  </span>
                </p>
              </div>
            </div>
          </div>
        </section>

        <section className="border-y border-outline-variant bg-surface-container-low">
          <div className="mx-auto grid max-w-[1280px] grid-cols-1 gap-8 px-page-margin py-10 md:px-8 md:py-14 lg:grid-cols-12 lg:gap-10">
            <div className="flex flex-col gap-8 lg:col-span-7">
              <div className="flex flex-col gap-3">
                <h2 className="font-headline text-headline-md text-on-surface md:text-headline-lg">
                  About This Harvest
                </h2>
                {batch.description.trim() !== "" ? (
                  <p className="max-w-prose whitespace-pre-line font-body text-body-md text-on-surface-variant">
                    {batch.description}
                  </p>
                ) : null}
              </div>

              <div className="rounded-md border border-outline-variant bg-surface-container-lowest p-5 md:flex md:items-start md:gap-5 md:p-6">
                <div className="mb-4 flex h-16 w-16 shrink-0 items-center justify-center rounded border border-outline-variant bg-surface-container-low text-primary md:mb-0">
                  <Icon name="agriculture" className="h-8 w-8" />
                </div>
                <div className="flex flex-col gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-headline text-headline-sm text-on-surface">
                      {batch.farmName}
                    </h3>
                    {batch.operatorVerified ? (
                      <Badge variant="success">
                        <Icon name="verified" className="h-3.5 w-3.5" />
                        Verified Farm Partner
                      </Badge>
                    ) : (
                      <Badge variant="tertiary">Verification Pending</Badge>
                    )}
                  </div>
                  <p className="font-body text-body-sm text-on-surface-variant">
                    Operator:{" "}
                    <strong className="text-on-surface">{batch.operatorName}</strong>
                    {" · "}Location:{" "}
                    <strong className="text-on-surface">{batch.district}</strong>
                  </p>
                  <p className="font-body text-body-sm text-on-surface-variant">
                    Farm partner for this harvest batch.
                  </p>
                </div>
              </div>
            </div>

            <aside className="rounded-md border border-outline-variant bg-surface-container-lowest p-5 md:p-6 lg:col-span-5">
              <h2 className="font-headline text-headline-md text-on-surface">
                Harvest Information
              </h2>
              <div className="my-4 flex flex-col gap-2">
                <div className="flex items-center justify-between gap-3 font-body text-body-sm">
                  <span className="text-on-surface-variant">Available</span>
                  <strong className="tabular-nums text-primary">
                    {formatAvailableKg(batch.availableKg)}
                  </strong>
                </div>
                <div
                  role="progressbar"
                  aria-label={`${batch.availableKg} of ${batch.totalKg} kilograms available`}
                  aria-valuemin={0}
                  aria-valuemax={batch.totalKg}
                  aria-valuenow={batch.availableKg}
                  className="h-2.5 w-full overflow-hidden rounded-full bg-surface-container"
                >
                  <div
                    className="h-full rounded-full bg-primary"
                    style={{ width: `${availablePercent}%` }}
                  />
                </div>
              </div>
              <dl className="divide-y divide-outline-variant border-y border-outline-variant font-body text-body-sm">
                <div className="flex items-center justify-between gap-3 py-3">
                  <dt className="text-on-surface-variant">Total Harvest</dt>
                  <dd className="font-bold tabular-nums text-on-surface">
                    {formatAvailableKg(batch.totalKg)}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-3 py-3">
                  <dt className="text-on-surface-variant">Available</dt>
                  <dd className="font-bold tabular-nums text-on-surface">
                    {formatAvailableKg(batch.availableKg)}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-3 py-3">
                  <dt className="text-on-surface-variant">Expected Harvest Date</dt>
                  <dd className="font-bold tabular-nums text-on-surface">
                    {formatHarvestDate(batch.harvestDate)}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-3 py-3">
                  <dt className="text-on-surface-variant">Minimum Order Quantity</dt>
                  <dd className="font-bold tabular-nums text-on-surface">
                    {formatAvailableKg(batch.minOrderKg)}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-3 py-3">
                  <dt className="text-on-surface-variant">Delivery Charge</dt>
                  <dd className="font-bold tabular-nums text-on-surface">
                    {formatBdt(batch.deliveryCharge)}
                  </dd>
                </div>
              </dl>
            </aside>
          </div>
        </section>

        <section className="mx-auto max-w-[1280px] px-page-margin py-10 pb-24 md:px-8 md:py-14">
          <div className="flex flex-col gap-4 rounded-md border border-outline-variant bg-surface-container-lowest p-5 md:flex-row md:items-center md:justify-between md:p-6">
            <div>
              <h2 className="font-headline text-headline-sm text-on-surface md:text-headline-md">
                Explore More Harvests
              </h2>
              <p className="mt-1 font-body text-body-sm text-on-surface-variant">
                Browse other {batch.category.toLowerCase()} batches from the public catalog.
              </p>
            </div>
            <div className="flex flex-col gap-3 sm:flex-row">
              <ButtonLink
                href={`/batches?category=${encodeURIComponent(batch.category)}`}
                variant="outline"
              >
                More in {batch.category}
              </ButtonLink>
              <ButtonLink href="/batches">View All Harvests</ButtonLink>
            </div>
          </div>
        </section>
      </main>

      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-outline-variant bg-surface-container-lowest px-page-margin py-3 md:hidden">
          <div className="mx-auto flex max-w-[1280px] items-center justify-between gap-3">
            <div className="shrink-0">
              <span className="block font-label text-label-sm text-on-surface-variant">
                Price
              </span>
              <span className="font-title text-title-lg tabular-nums text-primary">
                {formatPricePerKg(batch.pricePerKg)} / kg
              </span>
            </div>
            {session.isPending ? (
              <Button disabled className="flex-1">
                Checking account…
              </Button>
            ) : orderBlockReason !== null ? (
              <Button disabled className="flex-1">
                {unavailableActionLabel(batch, orderBlockReason)}
              </Button>
            ) : isBuyer ? (
              <Button onClick={() => setDialogOpen(true)} className="flex-1">
                Pre-order Now
              </Button>
            ) : buyer ? (
              <Button disabled className="flex-1">
                Ordering Restricted
              </Button>
            ) : (
              <ButtonLink href={signInHref} className="flex-1">
                Sign in to Pre-order
              </ButtonLink>
            )}
          </div>
      </div>

      {canOpenPreorder && buyer && dialogOpen ? (
        <PreorderDialog
          key={`${batch._id}:${buyer.email}`}
          batch={batch}
          buyer={{
            name: buyer.name,
            email: buyer.email,
            phone: buyer.phone,
            district: buyer.district,
            address: buyer.address,
          }}
          onClose={closeDialog}
        />
      ) : null}
    </>
  );
}

export function BatchDetailScreen({ id }: { id: string }) {
  const [detailResult, setDetailResult] = useState<{
    readonly id: string;
    readonly requestKey: number;
    readonly state: DetailState;
  } | null>(null);
  const [requestKey, setRequestKey] = useState(0);
  const { toast } = useToast();
  const detail =
    detailResult?.id === id && detailResult.requestKey === requestKey
      ? detailResult.state
      : { status: "loading" as const };

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    async function loadDetail() {
      try {
        const payload = await publicApiRequest<unknown>(
          `batches/${encodeURIComponent(id)}`,
          { signal: controller.signal },
        );
        if (!active) return;
        const batch = parseBatchDetailResponse(payload);
        setDetailResult({
          id,
          requestKey,
          state: batch ? { status: "success", batch } : { status: "error" },
        });
      } catch (error) {
        if (!active || isAbortError(error)) return;
        if (
          error instanceof ApiRequestError &&
          (error.status === 400 || error.status === 404)
        ) {
          setDetailResult({ id, requestKey, state: { status: "not-found" } });
          return;
        }
        setDetailResult({ id, requestKey, state: { status: "error" } });
        toast({ variant: "error", title: "Unable to load harvest", description: "Please try again or view all harvests." });
      }
    }

    void loadDetail();
    return () => {
      active = false;
      controller.abort();
    };
  }, [id, requestKey, toast]);

  const retry = useCallback(() => {
    setRequestKey((key) => key + 1);
  }, []);

  const content =
    detail.status === "loading" ? (
      <DetailLoading />
    ) : detail.status === "not-found" ? (
      <BatchNotFound />
    ) : detail.status === "error" ? (
      <DetailError onRetry={retry} />
    ) : (
      <DetailContent batch={detail.batch} requestedId={id} />
    );

  return <BatchDetailLayout>{content}</BatchDetailLayout>;
}

export function InvalidBatchIdentifierScreen() {
  return (
    <BatchDetailLayout>
      <BatchNotFound />
    </BatchDetailLayout>
  );
}
