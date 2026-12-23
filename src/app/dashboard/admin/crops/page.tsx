import type { Metadata } from "next";
import { AdminCropsPage } from "@/features/admin/admin-crops-page";
export const metadata: Metadata={title:"Manage Crops"};
export default function Page(){return <AdminCropsPage/>}
