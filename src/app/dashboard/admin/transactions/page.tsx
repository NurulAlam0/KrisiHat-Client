import type { Metadata } from "next";
import { AdminTransactionsPage } from "@/features/admin/admin-transactions-page";
export const metadata: Metadata={title:"Transactions"};
export default function Page(){return <AdminTransactionsPage/>}
