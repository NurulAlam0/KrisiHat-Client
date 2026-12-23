import Link from "next/link";
import type { ButtonHTMLAttributes, ComponentProps } from "react";
import { cn } from "@/lib/cn";

export type ButtonVariant =
  | "primary"
  | "outline"
  | "outlineFill"
  | "outlineSoft"
  | "inverse"
  | "neutral";

export type ButtonSize = "sm" | "md" | "nav" | "lg" | "cta" | "story";

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    "bg-primary text-on-primary hover:bg-secondary focus-visible:outline-primary",
  outline:
    "border border-primary bg-surface-container-lowest text-primary hover:bg-primary-container focus-visible:outline-primary",
  outlineFill:
    "border border-primary bg-surface-container-lowest text-primary hover:bg-primary hover:text-on-primary focus-visible:outline-primary",
  outlineSoft:
    "border border-primary text-primary hover:bg-secondary-container focus-visible:outline-primary",
  inverse:
    "bg-surface-container-lowest text-primary hover:bg-primary-container focus-visible:outline-on-primary",
  neutral:
    "border border-outline-variant bg-surface-container-lowest text-on-surface hover:bg-surface-container-low focus-visible:outline-primary",
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: "px-4 py-2 text-label-md",
  md: "px-6 py-2.5 text-label-lg",
  nav: "px-4 py-2.5 text-label-lg lg:px-6",
  lg: "px-7 py-3.5 text-label-lg",
  cta: "px-7 py-3 text-label-lg",
  story: "px-6 py-3 text-label-lg",
};

export function buttonClasses({
  variant = "primary",
  size = "md",
  fullWidth = false,
  className,
}: {
  variant?: ButtonVariant;
  size?: ButtonSize;
  fullWidth?: boolean;
  className?: string;
} = {}): string {
  return cn(
    "inline-flex items-center justify-center gap-2 rounded font-label transition-colors duration-state-change focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:bg-primary",
    variantClasses[variant],
    sizeClasses[size],
    fullWidth && "w-full",
    className,
  );
}

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  fullWidth?: boolean;
}

export function Button({
  variant = "primary",
  size = "md",
  fullWidth = false,
  className,
  type = "button",
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={buttonClasses({ variant, size, fullWidth, className })}
      {...props}
    />
  );
}

type ButtonLinkProps = ComponentProps<typeof Link> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  fullWidth?: boolean;
};

export function ButtonLink({
  variant = "primary",
  size = "md",
  fullWidth = false,
  className,
  ...props
}: ButtonLinkProps) {
  return (
    <Link
      className={buttonClasses({ variant, size, fullWidth, className })}
      {...props}
    />
  );
}
