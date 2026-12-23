import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminUsersPage } from "@/features/admin/admin-users-page";
export const metadata: Metadata={title:"Manage Users"};
export default function Page(){return <Suspense><AdminUsersPage/></Suspense>}
