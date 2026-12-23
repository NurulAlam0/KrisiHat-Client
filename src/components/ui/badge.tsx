import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

export type BadgeVariant = "success" | "neutral" | "tertiary" | "primary";

const variantClasses: Record<BadgeVariant, string> = {
  success: "bg-secondary-container text-on-secondary-container",
  neutral: "bg-surface-container-high text-on-surface-variant",
  tertiary: "bg-tertiary-container text-on-tertiary-container",
  primary: "bg-primary text-on-primary",
};

const dotClasses: Record<BadgeVariant, string> = {
  success: "bg-secondary",
  neutral: "bg-outline",
  tertiary: "bg-tertiary",
  primary: "bg-on-primary",
};

interface BadgeProps {
  children: ReactNode;
  variant?: BadgeVariant;
  dot?: boolean;
  dotClassName?: string;
  className?: string;
}

/** Rounded status pill used on harvest cards and metadata labels. */
export function Badge({
  children,
  variant = "success",
  dot = false,
  dotClassName,
  className,
}: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 font-label text-label-sm",
        variantClasses[variant],
        className,
      )}
    >
      {dot ? (
        <span
          aria-hidden="true"
          className={cn(
            "h-1.5 w-1.5 rounded-full",
            dotClasses[variant],
            dotClassName,
          )}
        />
      ) : null}
      {children}
    </span>
  );
}
