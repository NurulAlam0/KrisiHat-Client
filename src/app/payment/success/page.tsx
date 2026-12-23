import type { Metadata } from "next";
import { Suspense } from "react";
import { PaymentResultPage } from "@/features/payments/payment-result-page";

export const metadata: Metadata = { title: "Payment Status" };

export default function PaymentSuccessRoute() {
  return <Suspense fallback={<div role="status" className="sr-only">Loading payment status…</div>}><PaymentResultPage route="success" /></Suspense>;
}
