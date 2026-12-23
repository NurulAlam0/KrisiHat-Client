import type { Metadata } from "next";
import { BuyerOverviewPage } from "@/features/dashboard/buyer-overview-page";

export const metadata: Metadata = {
  title: "Buyer Overview",
};

export default function BuyerOverviewRoute() {
  return <BuyerOverviewPage />;
}
