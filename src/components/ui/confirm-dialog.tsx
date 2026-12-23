"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icons";
import { cn } from "@/lib/cn";

export interface ConfirmDialogProps {
  readonly open: boolean;
  readonly title: string;
  readonly description?: string;
  readonly confirmLabel?: string;
  readonly cancelLabel?: string;
  readonly variant?: "destructive" | "neutral";
  readonly loading?: boolean;
  readonly onConfirm: () => void | Promise<void>;
  readonly onCancel: () => void;
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  variant = "destructive",
  loading = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps): ReactNode {
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const firstFocusable = dialogRef.current?.querySelector<HTMLElement>(
      "button, [href], input, select, textarea, [autofocus]",
    );
    firstFocusable?.focus();
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onCancel();
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, onCancel]);

  if (!open) return null;

  const confirmVariant = variant === "destructive" ? "primary" : "outline";

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-on-surface/40 sm:items-stretch sm:inset-0"
      onClick={(event) => {
        if (event.target === event.currentTarget) onCancel();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-dialog-title"
        aria-describedby="confirm-dialog-description"
        className={cn(
          "max-w-md w-full overflow-y-auto rounded-xl border border-outline-variant bg-surface-container-lowest p-6 sm:p-8 shadow-card transition-all duration-state-change",
          open ? "opacity-100 scale-100" : "opacity-0 scale-95",
        )}
      >
        <div className="flex flex-col gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded bg-primary-container text-on-primary-container">
              <Icon name="help" className="h-5 w-5" />
            </div>
            <h2 id="confirm-dialog-title" className="font-headline text-headline-sm text-on-surface">
              {title}
            </h2>
          </div>
          {description !== undefined && (
            <p id="confirm-dialog-description" className="font-body text-body-sm text-on-surface-variant leading-relaxed">
              {description}
            </p>
          )}
          <div className="mt-6 flex items-center justify-end gap-3">
            <Button
              type="button"
              variant="neutral"
              onClick={onCancel}
              disabled={loading}
            >
              {cancelLabel}
            </Button>
            <Button
              type="button"
              variant={confirmVariant}
              onClick={onConfirm}
              disabled={loading}
              autoFocus
            >
              {loading ? "Processing…" : confirmLabel}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
