"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Icon } from "@/components/ui/icons";
import { cn } from "@/lib/cn";

export type ToastVariant = "success" | "error" | "info";

export interface Toast {
  readonly id: string;
  readonly variant: ToastVariant;
  readonly title: string;
  readonly description?: string;
  readonly duration?: number;
}

interface ToastContextValue {
  readonly toast: (toast: Omit<Toast, "id">) => string;
  readonly dismiss: (id: string) => void;
  readonly toasts: readonly Toast[];
}

const ToastContext = createContext<ToastContextValue | undefined>(undefined);

const DEFAULT_DURATION = 5000;

const variantIcon: Record<ToastVariant, { name: Parameters<typeof Icon>[0]["name"]; className?: string }> = {
  success: { name: "check_circle", className: "text-success" },
  error: { name: "error_outline", className: "text-error" },
  info: { name: "info", className: "text-primary" },
};

export const variantClasses: Record<ToastVariant, string> = {
  success: "bg-secondary-container border border-secondary text-on-secondary-container",
  error: "bg-tertiary-container border border-tertiary text-on-tertiary-container",
  info: "bg-primary-container border border-primary text-on-primary-container",
};

function ToastItem({ toast, onDismiss }: { readonly toast: Toast; readonly onDismiss: (id: string) => void }): ReactNode {
  const { variant, title, description, id } = toast;
  const icon = variantIcon[variant];
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [dismissing, setDismissing] = useState(false);

  useEffect(() => {
    const duration = toast.duration ?? DEFAULT_DURATION;
    timerRef.current = setTimeout(() => {
      setDismissing(true);
      onDismiss(id);
    }, duration);
    return () => {
      if (timerRef.current !== null) clearTimeout(timerRef.current);
    };
  }, [id, toast.duration, onDismiss]);

  const handleDismiss = () => {
    setDismissing(true);
    onDismiss(id);
  };

  return (
    <div
      role="alert"
      aria-live="polite"
      className={cn(
        "flex items-start gap-3 rounded border p-4 shadow-card transition-all duration-state-change",
        variantClasses[variant],
        dismissing && "opacity-0 translate-x-4 pointer-events-none",
      )}
    >
      <div className="flex shrink-0 items-center justify-center rounded bg-surface-container-lowest mt-0.5">
        <Icon name={icon.name} className={cn("h-5 w-5", icon.className)} />
      </div>
      <div className="flex flex-col gap-0.5 min-w-0 flex-1">
        <h3 className="font-title text-title-md leading-none">
          {title}
        </h3>
        {description !== undefined ? (
          <p className="font-body text-body-sm leading-relaxed">
            {description}
          </p>
        ) : null}
      </div>
      <button
        type="button"
        aria-label="Dismiss notification"
        onClick={handleDismiss}
        className="shrink-0 flex h-8 w-8 shrink-0 items-center justify-center rounded border border-outline-variant bg-surface-container-lowest text-on-surface-variant hover:bg-surface-container-low focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      >
        <Icon name="close" className="h-4 w-4" />
      </button>
    </div>
  );
}

export function ToastProvider({ children }: { readonly children: ReactNode }): ReactNode {
  const [toasts, setToasts] = useState<readonly Toast[]>([]);

  const toast = useCallback((input: Omit<Toast, "id">): string => {
    const id = crypto.randomUUID();
    const next: Toast = { ...input, id, duration: input.duration ?? DEFAULT_DURATION };
    setToasts((current) => [...current, next]);
    return id;
  }, []);

  const dismiss = useCallback((id: string): void => {
    setToasts((current) => current.filter((item) => item.id !== id));
  }, []);

  const value = useMemo<ToastContextValue>(() => ({ toast, dismiss, toasts }), [toast, dismiss, toasts]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        aria-label="Notifications"
        className="fixed top-4 right-4 z-50 flex flex-col gap-2 pointer-events-none sm:top-6 sm:right-6 lg:top-8 lg:right-8"
      >
        {toasts.map((toast) => (
          <div key={toast.id} className="pointer-events-auto">
            <ToastItem toast={toast} onDismiss={dismiss} />
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const context = useContext(ToastContext);
  if (context === undefined) {
    throw new Error("useToast must be used within a ToastProvider.");
  }
  return context;
}
