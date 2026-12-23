import type { Metadata } from "next";
import { OperatorOverviewPage } from "@/features/operator/operator-overview-page";
export const metadata: Metadata = { title: "Operator Overview" };
export default function OperatorOverviewRoute() { return <OperatorOverviewPage />; }
