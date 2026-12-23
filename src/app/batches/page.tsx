import type { Metadata } from "next";
import { Suspense } from "react";
import { PublicNavbar } from "@/components/layout/public-navbar";
import { SiteFooter } from "@/components/layout/site-footer";
import {
  BatchListingFallback,
  HarvestBatchListing,
} from "@/features/batches/catalog-page";

export const metadata: Metadata = {
  title: "Harvest Batches",
  description:
    "Explore upcoming harvest batches from farmer groups across Bangladesh.",
};

export default function BatchesPage() {
  return (
    <div className="flex min-h-screen flex-col">
      <PublicNavbar />
      <Suspense fallback={<BatchListingFallback />}>
        <HarvestBatchListing />
      </Suspense>
      <SiteFooter />
    </div>
  );
}
