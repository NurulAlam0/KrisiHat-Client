import type { Metadata } from "next";
import { Suspense } from "react";
import { BuyerOrdersPage } from "@/features/dashboard/buyer-orders-page";

export const metadata: Metadata = {
  title: "My Orders",
};

export default function BuyerOrdersRoute() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-[1160px] px-page-margin py-8 lg:px-10" role="status">
          <div className="h-10 w-48 animate-pulse rounded bg-surface-container motion-reduce:animate-none" />
          <span className="sr-only">Loading buyer orders page…</span>
        </div>
      }
    >
      <BuyerOrdersPage />
    </Suspense>
  );
}
