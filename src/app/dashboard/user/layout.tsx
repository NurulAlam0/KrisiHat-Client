"use client";

import type { ReactNode } from "react";
import { BuyerDashboardLayout } from "@/features/dashboard/buyer-dashboard-shell";

export default function BuyerDashboardRootLayout({
  children,
}: Readonly<{ children: ReactNode }>) {
  return <BuyerDashboardLayout>{children}</BuyerDashboardLayout>;
}
