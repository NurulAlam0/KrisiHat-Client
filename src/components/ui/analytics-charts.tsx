import type { ReactNode } from "react";
import { Card } from "@/components/ui/card";
import { Icon, type IconName } from "@/components/ui/icons";
import { cn } from "@/lib/cn";
import { formatBdt } from "@/lib/format";

/** Status → design-token tone, shared by the orders and batches breakdowns. */
export const ORDER_STATUS_SEGMENTS = [
  { key: "pending", label: "Pending", className: "bg-warning" },
  { key: "confirmed", label: "Confirmed", className: "bg-primary" },
  { key: "dispatched", label: "Dispatched", className: "bg-secondary" },
  { key: "delivered", label: "Delivered", className: "bg-success" },
  { key: "failed", label: "Failed", className: "bg-error" },
  { key: "cancelled", label: "Cancelled", className: "bg-outline" },
] as const;

export const BATCH_STATUS_SEGMENTS = [
  { key: "open", label: "Open", className: "bg-primary" },
  { key: "dispatched", label: "Dispatched", className: "bg-secondary" },
  { key: "delivered", label: "Delivered", className: "bg-success" },
  { key: "cancelled", label: "Cancelled", className: "bg-outline" },
] as const;

/** `2026-12` → `Dec`, used for the month axis. */
export function monthLabel(month: string): string {
  const date = new Date(`${month}-01T00:00:00Z`);
  return Number.isNaN(date.getTime()) ? month : date.toLocaleString("en-US", { month: "short", timeZone: "UTC" });
}

/** `৳125000` → `৳125k`, for axis ticks only; cards always show full amounts. */
function compactBdt(value: number): string {
  if (value < 1000) return formatBdt(value);
  const scaled = value / 1000;
  return `৳${scaled >= 100 ? Math.round(scaled) : Math.round(scaled * 10) / 10}k`;
}

/** Axis ticks for count charts: `3`, `2`, `0`, `1200` → `1.2k`. */
export function compactCount(value: number): string {
  if (!Number.isInteger(value) && value < 1000) return String(Math.round(value * 10) / 10);
  const rounded = Math.round(value);
  if (rounded < 1000) return String(rounded);
  const scaled = rounded / 1000;
  return `${scaled >= 100 ? Math.round(scaled) : Math.round(scaled * 10) / 10}k`;
}

export function AnalyticsCard({
  title,
  subtitle,
  children,
  footer,
  className,
}: {
  title: string;
  subtitle?: string;
  children: ReactNode;
  footer?: ReactNode;
  className?: string;
}) {
  return (
    <Card className={cn("flex flex-col p-5", className)}>
      <div>
        <h3 className="font-title text-title-lg">{title}</h3>
        {subtitle ? <p className="mt-1 font-body text-body-sm text-on-surface-variant">{subtitle}</p> : null}
      </div>
      <div className="mt-5 flex flex-1 flex-col">{children}</div>
      {footer ? <div className="mt-4 font-body text-body-sm text-on-surface-variant">{footer}</div> : null}
    </Card>
  );
}

export function KpiCard({
  label,
  value,
  hint,
  icon,
  accent = false,
}: {
  label: string;
  value: string;
  hint?: string;
  icon: IconName;
  accent?: boolean;
}) {
  return (
    <article
      className={cn(
        "flex flex-col justify-between gap-4 rounded-md border p-5",
        accent
          ? "border-primary bg-primary text-on-primary"
          : "border-outline-variant bg-surface-container-lowest",
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <span className={cn("font-label text-label-md", accent ? "text-on-primary/80" : "text-on-surface-variant")}>
          {label}
        </span>
        <span
          className={cn(
            "flex h-9 w-9 shrink-0 items-center justify-center rounded",
            accent ? "bg-on-primary/15 text-on-primary" : "bg-primary-container text-on-primary-container",
          )}
        >
          <Icon name={icon} className="h-5 w-5" />
        </span>
      </div>
      <div>
        <p className="font-headline text-headline-md tabular-nums">{value}</p>
        {hint ? (
          <p className={cn("mt-1 font-body text-body-sm", accent ? "text-on-primary/80" : "text-on-surface-variant")}>
            {hint}
          </p>
        ) : null}
      </div>
    </article>
  );
}

export function AnalyticsEmpty({ title, hint }: { title: string; hint?: string }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-1.5 rounded border border-dashed border-outline-variant bg-surface-container-low px-4 py-8 text-center">
      <Icon name="search_off" className="h-6 w-6 text-outline" />
      <p className="font-title text-title-md">{title}</p>
      {hint ? <p className="font-body text-body-sm text-on-surface-variant">{hint}</p> : null}
    </div>
  );
}

export interface BarChartRow {
  readonly label: string;
  readonly value: number;
  readonly valueLabel: string;
}

/**
 * Vertical bar chart with a three-tick value axis. Bars keep a minimum height
 * so zero-value months stay visible instead of disappearing.
 */
export function BarChart({
  rows,
  ariaLabel,
  toneClassName = "bg-primary",
  formatAxis = compactBdt,
}: {
  rows: readonly BarChartRow[];
  ariaLabel: string;
  toneClassName?: string;
  formatAxis?: (value: number) => string;
}) {
  const max = Math.max(1, ...rows.map((row) => row.value));
  const readable = rows
    .filter((row) => row.value > 0)
    .map((row) => `${row.label}: ${row.valueLabel}`)
    .join(", ");

  return (
    <div className="flex gap-3">
      <div className="flex w-14 shrink-0 flex-col justify-between py-0.5 text-right font-mono text-mono-sm text-on-surface-variant">
        <span>{formatAxis(max)}</span>
        <span>{formatAxis(max / 2)}</span>
        <span>{formatAxis(0)}</span>
      </div>
      <div className="min-w-0 flex-1">
        <div
          role="img"
          aria-label={`${ariaLabel}. ${readable || "No values recorded."}`}
          className="relative flex h-44 items-end gap-1.5 border-b border-outline-variant"
        >
          <span aria-hidden="true" className="absolute inset-x-0 top-0 border-t border-dashed border-outline-variant/70" />
          <span aria-hidden="true" className="absolute inset-x-0 top-1/2 border-t border-dashed border-outline-variant/70" />
          {rows.map((row) => (
            <div key={row.label} className="group relative flex h-full flex-1 items-end justify-center">
              <div
                title={`${row.label}: ${row.valueLabel}`}
                className={cn(
                  "w-full max-w-10 rounded-t transition-opacity group-hover:opacity-80",
                  row.value > 0 ? toneClassName : "bg-surface-container-high",
                )}
                style={{ height: `${Math.max(3, (row.value / max) * 168)}px` }}
              />
            </div>
          ))}
        </div>
        <div className="mt-2 flex gap-1.5">
          {rows.map((row) => (
            <span
              key={row.label}
              className="min-w-0 flex-1 truncate text-center font-body text-body-sm text-on-surface-variant"
            >
              {row.label}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

/** Horizontal stacked bar plus a count legend, used for status breakdowns. */
export function StatusBreakdown({
  segments,
  counts,
  ariaLabel,
}: {
  segments: readonly { readonly key: string; readonly label: string; readonly className: string }[];
  counts: Readonly<Record<string, number>>;
  ariaLabel: string;
}) {
  const total = segments.reduce((sum, segment) => sum + (counts[segment.key] ?? 0), 0);
  if (total === 0) {
    return <AnalyticsEmpty title="No records yet" hint="Statuses appear as soon as records are created." />;
  }

  return (
    <div className="flex flex-1 flex-col justify-between gap-5">
      <div
        role="img"
        aria-label={`${ariaLabel}. ${segments
          .map((segment) => `${segment.label}: ${counts[segment.key] ?? 0}`)
          .join(", ")}`}
        className="flex h-3.5 w-full overflow-hidden rounded-full bg-surface-container"
      >
        {segments
          .filter((segment) => (counts[segment.key] ?? 0) > 0)
          .map((segment) => (
            <span
              key={segment.key}
              title={`${segment.label}: ${counts[segment.key] ?? 0}`}
              className={cn("h-full", segment.className)}
              style={{ width: `${((counts[segment.key] ?? 0) / total) * 100}%` }}
            />
          ))}
      </div>
      <dl className="grid grid-cols-2 gap-x-5 gap-y-2.5 sm:grid-cols-3">
        {segments.map((segment) => (
          <div key={segment.key} className="flex items-center gap-2">
            <span aria-hidden="true" className={cn("h-2.5 w-2.5 shrink-0 rounded-full", segment.className)} />
            <dt className="min-w-0 truncate font-body text-body-sm text-on-surface-variant">{segment.label}</dt>
            <dd className="ml-auto font-title text-title-md tabular-nums">{counts[segment.key] ?? 0}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

/** Ranked revenue list for the top farmer groups card. */
export function RankedRevenueList({ items }: { items: readonly { readonly label: string; readonly amountBdt: number }[] }) {
  if (items.length === 0) {
    return <AnalyticsEmpty title="No revenue recorded yet" hint="Ranked once payments succeed." />;
  }
  return (
    <ol className="flex flex-1 flex-col justify-center gap-3.5">
      {items.map((item, index) => (
        <li key={item.label} className="flex items-center gap-3">
          <span
            className={cn(
              "flex h-7 w-7 shrink-0 items-center justify-center rounded-full font-label text-label-sm tabular-nums",
              index === 0 ? "bg-tertiary-container text-on-tertiary-container" : "bg-surface-container-high text-on-surface-variant",
            )}
          >
            {index + 1}
          </span>
          <span className="min-w-0 flex-1 truncate font-title text-title-md" title={item.label}>
            {item.label}
          </span>
          <span className="shrink-0 font-title text-title-md tabular-nums">{formatBdt(item.amountBdt)}</span>
        </li>
      ))}
    </ol>
  );
}

/**
 * Radial progress ring drawn with plain SVG. The percentage is clamped to
 * 0–100 so a bad input can never render a broken arc.
 */
export function DonutGauge({
  percent,
  label,
  caption,
  toneClassName = "stroke-primary",
}: {
  percent: number;
  label: string;
  caption?: string;
  toneClassName?: string;
}) {
  const clamped = Math.min(100, Math.max(0, percent));
  const radius = 54;
  const circumference = 2 * Math.PI * radius;
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-3">
      <div className="relative">
        <svg
          width="140"
          height="140"
          viewBox="0 0 140 140"
          role="img"
          aria-label={`${label}: ${Math.round(clamped)}%`}
        >
          <circle cx="70" cy="70" r={radius} fill="none" strokeWidth="12" className="stroke-surface-container" />
          <circle
            cx="70"
            cy="70"
            r={radius}
            fill="none"
            strokeWidth="12"
            strokeLinecap="round"
            className={cn("transition-[stroke-dashoffset] duration-500", toneClassName)}
            strokeDasharray={circumference}
            strokeDashoffset={circumference * (1 - clamped / 100)}
            transform="rotate(-90 70 70)"
          />
        </svg>
        <span className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="font-headline text-headline-md tabular-nums">{Math.round(clamped)}%</span>
          <span className="font-body text-body-sm text-on-surface-variant">{label}</span>
        </span>
      </div>
      {caption ? <p className="text-center font-body text-body-sm text-on-surface-variant">{caption}</p> : null}
    </div>
  );
}

export interface MetricRow {
  readonly label: string;
  readonly value: string;
  readonly hint?: string;
}

/** Label/value rows used by the operator Performance card. */
export function MetricList({ rows }: { rows: readonly MetricRow[] }) {
  return (
    <dl className="flex flex-1 flex-col justify-center gap-4">
      {rows.map((row) => (
        <div key={row.label} className="flex items-start justify-between gap-4 border-b border-outline-variant pb-4 last:border-b-0 last:pb-0">
          <div className="min-w-0">
            <dt className="font-title text-title-md">{row.label}</dt>
            {row.hint ? <dd className="mt-0.5 font-body text-body-sm text-on-surface-variant">{row.hint}</dd> : null}
          </div>
          <dd className="shrink-0 font-headline text-headline-sm tabular-nums">{row.value}</dd>
        </div>
      ))}
    </dl>
  );
}
