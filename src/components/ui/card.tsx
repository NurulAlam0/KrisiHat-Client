import type { HTMLAttributes } from "react";
import { cn } from "@/lib/cn";

/** Base editorial card: white surface, 1px warm border, 12px radius. */
export function Card({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "rounded-md border border-outline-variant bg-surface-container-lowest",
        className,
      )}
      {...props}
    />
  );
}
