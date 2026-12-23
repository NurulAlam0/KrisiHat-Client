import type { Metadata } from "next";
import { Suspense } from "react";
import { MyBatchesPage } from "@/features/operator/my-batches-page";
export const metadata: Metadata = { title: "My Batches" };
export default function MyBatchesRoute() {
  return <Suspense fallback={<div role="status" className="sr-only">Loading batches…</div>}><MyBatchesPage /></Suspense>;
}
