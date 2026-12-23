"use client";

import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { AuthenticatedGuard, AuthLoadingView } from "@/components/auth/auth-guards";
import { PublicNavbar } from "@/components/layout/public-navbar";
import { SiteFooter } from "@/components/layout/site-footer";
import { Badge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { Icon } from "@/components/ui/icons";
import { protectedApiRequest } from "@/lib/api-client";
import { formatBdt } from "@/features/batches/batch-display";
import { useAuthSession } from "@/providers/auth-provider";
import {
  parsePaymentStatusResponse,
  type PaymentStatusResponse,
} from "./payment-contract";

type ResultRoute = "success" | "fail" | "cancel";
type LoadState =
  | { readonly status: "loading" }
  | { readonly status: "error"; readonly message: string }
  | { readonly status: "success"; readonly data: PaymentStatusResponse };

function isSessionId(value: string | null): value is string {
  return value !== null && /^cs_test_[A-Za-z0-9_]{8,}$/.test(value);
}

function PaymentResultContent() {
  const searchParams = useSearchParams();
  const sessionId = searchParams.get("session_id");
  const [load, setLoad] = useState<LoadState>(
    isSessionId(sessionId) ? { status: "loading" } : {
      status: "error",
      message: "This payment result has no valid Checkout session reference.",
    },
  );
  const [refresh, setRefresh] = useState(0);
  const pollCount = useRef(0);

  const fetchStatus = useCallback(async (signal: AbortSignal) => {
    if (!isSessionId(sessionId)) return;
    const payload = await protectedApiRequest<unknown>(
      `payments/status?session_id=${encodeURIComponent(sessionId)}`,
      { signal },
    );
    return parsePaymentStatusResponse(payload);
  }, [sessionId]);

  useEffect(() => {
    if (!isSessionId(sessionId)) return;
    const controller = new AbortController();
    let timer: number | undefined;

    const run = async () => {
      try {
        const result = await fetchStatus(controller.signal);
        if (!result) return;
        setLoad({ status: "success", data: result });
        if (result.displayState === "processing" && pollCount.current < 10) {
          pollCount.current += 1;
          timer = window.setTimeout(() => void run(), 3000);
        }
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") return;
        setLoad({
          status: "error",
          message: "The saved payment status could not be retrieved. Please try again.",
        });
      }
    };
    pollCount.current = 0;
    void run();
    return () => {
      controller.abort();
      if (timer !== undefined) window.clearTimeout(timer);
    };
  }, [fetchStatus, refresh, sessionId]);

  if (load.status === "loading") {
    return (
      <main id="main-content" className="mx-auto flex w-full max-w-[1040px] flex-1 flex-col items-center justify-center px-page-margin py-16 text-center">
        <span className="mb-4 flex h-14 w-14 animate-pulse items-center justify-center rounded-full bg-primary-container text-on-primary-container motion-reduce:animate-none">
          <Icon name="schedule" className="h-7 w-7" />
        </span>
        <h1 className="font-headline text-headline-md">Checking payment status</h1>
        <p className="mt-2 max-w-md font-body text-body-sm text-on-surface-variant">
          Reading the saved Stripe Checkout and webhook state. No browser redirect is treated as payment proof.
        </p>
      </main>
    );
  }

  if (load.status === "error") {
    return (
      <main id="main-content" className="mx-auto flex w-full max-w-[1040px] flex-1 flex-col items-center justify-center gap-4 px-page-margin py-16 text-center">
        <span className="flex h-14 w-14 items-center justify-center rounded-full bg-tertiary-container text-on-tertiary-container">
          <Icon name="error_outline" className="h-7 w-7" />
        </span>
        <h1 className="font-headline text-headline-md">Payment status unavailable</h1>
        <p className="max-w-md font-body text-body-sm text-on-surface-variant">{load.message}</p>
        <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
          {isSessionId(sessionId) ? (
            <Button onClick={() => setRefresh((value) => value + 1)}>
              <Icon name="refresh" className="h-[18px] w-[18px]" /> Refresh Status
            </Button>
          ) : null}
          <ButtonLink href="/dashboard/user/orders" variant="neutral">View My Orders</ButtonLink>
        </div>
      </main>
    );
  }

  const { order, payment, displayState } = load.data;
  const confirmed = displayState === "confirmed";
  const refundPending = displayState === "refund_pending";
  const processing = displayState === "processing";
  const failed = displayState === "failed";
  const refunded = displayState === "refunded";

  const title = confirmed
    ? "Payment Successful!"
    : refundPending
      ? "Payment Received — Refund Pending"
      : processing
        ? "Payment Status Is Being Confirmed"
        : failed
          ? "Payment Unsuccessful"
          : refunded
            ? "Payment Refunded"
            : "Checkout Cancelled";
  const badgeText = confirmed
    ? "Payment Status: Succeeded"
    : refundPending
      ? "Payment Status: Refund Pending"
      : processing
        ? "Payment Status: Processing"
        : failed
          ? "Payment Status: Failed"
          : refunded
            ? "Payment Status: Refunded"
            : "Payment Status: Cancelled";
  const message = confirmed
    ? "The saved payment and order states confirm that your harvest pre-order was paid and fulfilled."
    : refundPending
      ? "Payment was captured, but the order could not be fulfilled. Refund confirmation is still pending."
      : processing
        ? "Final webhook confirmation is still pending. Refreshing checks the latest saved status without creating a duplicate payment."
        : failed
          ? "Your payment could not be completed. Review your order and retry only when appropriate."
          : refunded
            ? "The saved payment record confirms that the captured payment was refunded."
            : "The secure Checkout was cancelled. Your harvest order was not confirmed as paid.";

  return (
    <main id="main-content" className="mx-auto flex w-full max-w-[1040px] flex-1 flex-col gap-6 px-page-margin py-6 md:py-10">
      <section aria-live="polite" className="flex flex-col items-center gap-3 rounded-md border border-outline-variant bg-surface-container-lowest p-6 text-center sm:p-8">
        <span className={`flex h-14 w-14 items-center justify-center rounded-full ${confirmed ? "bg-primary-container text-on-primary-container" : refundPending ? "bg-tertiary-container text-on-tertiary-container" : failed ? "bg-error/10 text-error" : "bg-surface-container text-on-surface-variant"}`}>
          <Icon
            name={confirmed ? "check_circle" : refundPending ? "schedule" : failed ? "error_outline" : "payments"}
            className="h-7 w-7"
          />
        </span>
        <Badge variant="neutral" className={failed ? "bg-error/10 text-error" : confirmed ? "bg-primary-container text-on-primary-container" : "bg-surface-container text-on-surface-variant"}>
          {badgeText}
        </Badge>
        <h1 className="font-headline text-headline-md text-on-surface">{title}</h1>
        <p className="max-w-xl font-body text-body-md text-on-surface-variant">{message}</p>
        {processing ? (
          <div className="mt-2 flex flex-col items-center gap-2">
            <Button onClick={() => setRefresh((value) => value + 1)}>
              <Icon name="refresh" className="h-[18px] w-[18px]" /> Refresh Payment Status
            </Button>
            <p className="font-body text-body-sm text-on-surface-variant">
              Automatic polling is bounded; you can refresh manually.
            </p>
          </div>
        ) : null}
        {refundPending ? (
          <p className="max-w-xl rounded border border-tertiary/40 bg-tertiary-container/60 px-4 py-2.5 font-body text-body-sm text-on-tertiary-container">
            This is a captured-payment refund exception. It is not a confirmed refund or fulfilled order.
          </p>
        ) : null}
      </section>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <section aria-label="Order Summary" className="flex flex-col gap-4 rounded-md border border-outline-variant bg-surface-container-lowest p-5 sm:p-6">
          <div className="flex items-center justify-between gap-2 border-b border-outline-variant pb-3">
            <h2 className="font-title text-title-md">Order Summary</h2>
            <Badge variant="neutral">{order.status === "confirmed" ? "Confirmed" : order.status === "cancelled" ? "Cancelled" : order.status === "pending" ? "Pending Confirmation" : order.status}</Badge>
          </div>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-2.5 border-t border-outline-variant/60 pt-3 font-body text-body-sm">
            <div><dt className="text-on-surface-variant">Order ID</dt><dd className="font-mono text-mono-sm font-bold">{order.orderRef ?? "—"}</dd></div>
            <div><dt className="text-on-surface-variant">Order Total</dt><dd className="font-bold tabular-nums">{formatBdt(order.totalAmountBdt)}</dd></div>
          </dl>
        </section>
        <section aria-label="Payment Summary" className="flex flex-col gap-4 rounded-md border border-outline-variant bg-surface-container-lowest p-5 sm:p-6">
          <div className="flex items-center justify-between gap-2 border-b border-outline-variant pb-3">
            <h2 className="font-title text-title-md">Payment Summary</h2>
            <Badge variant="neutral">{paymentStatusLabel(payment.status)}</Badge>
          </div>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-2.5 font-body text-body-sm">
            <div><dt className="text-on-surface-variant">Payment Ref</dt><dd className="font-mono text-mono-sm font-bold">{payment.paymentRef ?? "—"}</dd></div>
            <div><dt className="text-on-surface-variant">Currency</dt><dd className="font-bold">{payment.currency.toUpperCase()}</dd></div>
            <div><dt className="text-on-surface-variant">Stripe Amount</dt><dd className="font-bold tabular-nums">{payment.currency === "bdt" ? formatBdt(payment.amount / 100) : `${payment.amount} minor units`}</dd></div>
            <div><dt className="text-on-surface-variant">Method</dt><dd className="font-bold">{payment.paymentMethodType ?? "Stripe Checkout"}</dd></div>
          </dl>
        </section>
      </div>

      <div className="flex flex-col justify-center gap-3 sm:flex-row">
        <ButtonLink href="/dashboard/user/orders">View My Orders</ButtonLink>
        <ButtonLink href="/dashboard/user/payments" variant="neutral">View Payment History</ButtonLink>
      </div>
    </main>
  );
}

function paymentStatusLabel(status: PaymentStatusResponse["payment"]["status"]): string {
  const labels: Record<PaymentStatusResponse["payment"]["status"], string> = {
    pending: "Pending",
    succeeded: "Successful",
    failed: "Failed",
    cancelled: "Cancelled",
    refund_pending: "Refund Pending",
    refunded: "Refunded",
  };
  return labels[status];
}

export function PaymentResultPage({ route }: { route: ResultRoute }) {
  void route;
  const session = useAuthSession();
  if (session.isPending) return <AuthLoadingView />;
  return (
    <div className="flex min-h-screen flex-col">
      <AuthenticatedGuard allowedRoles={["user"]}>
        <PublicNavbar />
        <PaymentResultContent />
        <SiteFooter />
      </AuthenticatedGuard>
    </div>
  );
}
