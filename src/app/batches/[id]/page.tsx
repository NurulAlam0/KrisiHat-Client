import type { Metadata } from "next";
import { Suspense } from "react";
import {
  BatchDetailFallback,
  BatchDetailScreen,
  InvalidBatchIdentifierScreen,
} from "@/features/batches/batch-detail-page";
import { isValidBatchIdentifier } from "@/features/batches/catalog";

export const metadata: Metadata = {
  title: "Harvest Details",
};

export default function BatchDetailsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<BatchDetailFallback />}>
      <ResolvedBatchDetails params={params} />
    </Suspense>
  );
}

async function ResolvedBatchDetails({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!isValidBatchIdentifier(id)) return <InvalidBatchIdentifierScreen />;

  return <BatchDetailScreen id={id} />;
}
