import type { Metadata } from "next";
import { AdminOverviewPage } from "@/features/admin/admin-overview-page";
export const metadata: Metadata={title:"Admin Overview"};
export default function Page(){return <AdminOverviewPage/>}
