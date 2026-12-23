import type { Metadata } from "next";
import { Suspense } from "react";
import { BatchOrdersPage } from "@/features/operator/batch-orders-page";
export const metadata: Metadata = { title: "Batch Orders" };
export default function BatchOrdersRoute() {
  return <Suspense fallback={<div role="status" className="sr-only">Loading batch orders…</div>}><BatchOrdersPage /></Suspense>;
}
