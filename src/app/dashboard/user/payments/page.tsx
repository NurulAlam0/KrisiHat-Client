import type { Metadata } from "next";
import { Suspense } from "react";
import { BuyerPaymentsPage } from "@/features/payments/buyer-payments-page";

export const metadata: Metadata = {
  title: "Payment History",
};

export default function BuyerPaymentsRoute() {
  return (
    <Suspense fallback={<div className="mx-auto max-w-[1160px] px-page-margin py-8 lg:px-10" role="status">
      <div className="h-10 w-48 animate-pulse rounded bg-surface-container motion-reduce:animate-none" />
      <span className="sr-only">Loading payment history…</span>
    </div>}>
      <BuyerPaymentsPage />
    </Suspense>
  );
}
