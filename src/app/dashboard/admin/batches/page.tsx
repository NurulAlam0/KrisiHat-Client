import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminBatchesPage } from "@/features/admin/admin-batches-page";
export const metadata: Metadata={title:"All Batches"};
export default function Page(){return <Suspense><AdminBatchesPage/></Suspense>}
