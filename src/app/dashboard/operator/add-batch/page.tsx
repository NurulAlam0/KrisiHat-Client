import type { Metadata } from "next";
import { AddBatchPage } from "@/features/operator/add-batch-page";
export const metadata: Metadata = { title: "Add New Batch" };
export default function AddBatchRoute() { return <AddBatchPage />; }
