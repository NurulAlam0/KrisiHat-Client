"use client";

import { useRouter } from "next/navigation";
import { Icon } from "@/components/ui/icons";

/**
 * Returns to the previous page when browser history exists; otherwise it
 * falls back to the homepage so the control is never a dead end.
 */
export function GoBackButton() {
  const router = useRouter();

  const handleClick = () => {
    if (window.history.length > 1) {
      router.back();
    } else {
      router.push("/");
    }
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      className="inline-flex cursor-pointer items-center gap-1.5 py-1.5 font-label text-label-md text-primary hover:underline md:py-0"
    >
      <span className="hidden md:inline-flex">
        <Icon name="arrow_back" className="h-4 w-4" />
      </span>
      <span>Go Back to Previous Page</span>
    </button>
  );
}
