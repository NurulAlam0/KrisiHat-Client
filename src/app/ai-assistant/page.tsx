import type { Metadata } from "next";
import { Suspense } from "react";
import { AiAssistantPage } from "@/features/ai/ai-assistant-page";

export const metadata: Metadata = { title: "AI Assistant" };

export default function AiAssistantRoute() {
  return (
    <Suspense fallback={<div role="status" className="sr-only">Loading AI Assistant…</div>}>
      <AiAssistantPage />
    </Suspense>
  );
}
