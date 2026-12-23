import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

interface ContainerProps {
  children: ReactNode;
  className?: string;
}

/** Centered 1280px editorial container with 20px mobile / 32px desktop gutters. */
export function Container({ children, className }: ContainerProps) {
  return (
    <div
      className={cn(
        "mx-auto w-full max-w-[1280px] px-page-margin md:px-8",
        className,
      )}
    >
      {children}
    </div>
  );
}
