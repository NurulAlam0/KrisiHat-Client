import type { BadgeVariant } from "@/components/ui/badge";
import { formatBdt } from "@/lib/format";
import { BATCH_STATUSES, type BatchStatus, type HomeBatch } from "./types";

export { formatBdt };

/** Number of cards requested and rendered in the homepage harvest grid. */
export const HOME_BATCH_LIMIT = 6;

/** Public list endpoint path relative to NEXT_PUBLIC_API_URL (which ends in /api). */
export const HOME_BATCHES_PATH = `batches?limit=${HOME_BATCH_LIMIT}`;

export interface BatchStatusPresentation {
  readonly label: string;
  readonly badgeVariant: BadgeVariant;
  readonly isAvailable: boolean;
}

const currencyNumberFormat = new Intl.NumberFormat("en-US", {
  maximumFractionDigits: 2,
});

const harvestDateFormat = new Intl.DateTimeFormat("en-GB", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

const shortHarvestDateFormat = new Intl.DateTimeFormat("en-GB", {
  day: "2-digit",
  month: "short",
  timeZone: "UTC",
});

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function isBatchStatus(value: unknown): value is BatchStatus {
  return (
    typeof value === "string" &&
    (BATCH_STATUSES as readonly string[]).includes(value)
  );
}

function readIdentifier(record: Record<string, unknown>): string | null {
  // The server model relies on Mongo's `_id`. Accept a plain `id` too so a
  // serializer that maps `_id` -> `id` does not break the homepage.
  const candidate =
    typeof record._id === "string"
      ? record._id
      : typeof record.id === "string"
        ? record.id
        : null;
  if (candidate === null) return null;
  const trimmed = candidate.trim();
  return trimmed === "" ? null : trimmed;
}

/**
 * Narrows one API item into the subset of `Batch` fields the card renders.
 * Optional display fields (`farmName`, `image`) degrade gracefully instead of
 * rejecting an otherwise valid batch.
 */
function normalizeHomeBatch(value: unknown): HomeBatch | null {
  if (!isRecord(value)) return null;

  const id = readIdentifier(value);
  if (id === null) return null;

  const title = typeof value.title === "string" ? value.title.trim() : "";
  const district = typeof value.district === "string" ? value.district.trim() : "";
  if (title === "" || district === "") return null;

  if (
    typeof value.harvestDate !== "string" ||
    !isFiniteNumber(value.availableKg) ||
    !isFiniteNumber(value.pricePerKg) ||
    !isBatchStatus(value.status)
  ) {
    return null;
  }

  return {
    _id: id,
    title,
    district,
    farmName: typeof value.farmName === "string" ? value.farmName.trim() : "",
    image: typeof value.image === "string" ? value.image.trim() : "",
    harvestDate: value.harvestDate,
    availableKg: Math.max(0, value.availableKg),
    pricePerKg: Math.max(0, value.pricePerKg),
    status: value.status,
  };
}

/**
 * Returns up to six available open batches from the server's first page.
 * B1 includes sold-out open batches, so the homepage may show fewer than six.
 */
export function extractHomeBatches(payload: unknown): HomeBatch[] | null {
  if (!isRecord(payload) || !Array.isArray(payload.batches)) return null;

  const batches: HomeBatch[] = [];
  for (const item of payload.batches) {
    const batch = normalizeHomeBatch(item);
    if (batch === null) return null;
    batches.push(batch);
  }
  return batches
    .filter((batch) => batch.status === "open" && batch.availableKg > 0)
    .slice(0, HOME_BATCH_LIMIT);
}

export function formatHarvestDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Date unavailable";
  return harvestDateFormat.format(date);
}

/**
 * Reads the paginated `total` when it is a sane non-negative integer that is
 * at least the number of returned batches; otherwise returns null.
 */
export function readBatchTotal(payload: unknown, returnedCount: number): number | null {
  if (!isRecord(payload)) return null;
  const total = payload.total;
  if (!isFiniteNumber(total) || !Number.isInteger(total) || total < 0) return null;
  if (total < returnedCount) return null;
  return total;
}

/**
 * Earliest upcoming harvest date among open, in-stock batches (falling back to
 * any batch with a valid date). Returns null when no date can be derived.
 */
export function findNextHarvestDate(batches: readonly HomeBatch[]): string | null {
  const preferred = batches.filter(
    (batch) => batch.status === "open" && batch.availableKg > 0,
  );
  const pool = preferred.length > 0 ? preferred : batches;

  let earliest: number | null = null;
  for (const batch of pool) {
    const timestamp = new Date(batch.harvestDate).getTime();
    if (Number.isNaN(timestamp)) continue;
    if (earliest === null || timestamp < earliest) earliest = timestamp;
  }
  if (earliest === null) return null;
  return shortHarvestDateFormat.format(new Date(earliest));
}

export function formatPricePerKg(value: number): string {
  return formatBdt(value);
}

export function formatAvailableKg(value: number): string {
  return `${currencyNumberFormat.format(value)} kg`;
}

/**
 * Presentation mapping for stored status plus derived sold-out state
 * (`availableKg === 0`). "Limited Stock" is not derived because the model and
 * spec define no threshold for it.
 */
export function presentBatchStatus(
  batch: Pick<HomeBatch, "status" | "availableKg">,
): BatchStatusPresentation {
  if (batch.status === "cancelled") {
    return { label: "Cancelled", badgeVariant: "neutral", isAvailable: false };
  }
  if (batch.status === "delivered") {
    return { label: "Delivered", badgeVariant: "neutral", isAvailable: false };
  }
  if (batch.status === "dispatched") {
    return { label: "Dispatched", badgeVariant: "tertiary", isAvailable: false };
  }
  if (batch.availableKg <= 0) {
    return { label: "Sold Out", badgeVariant: "neutral", isAvailable: false };
  }
  return { label: "Pre-order Open", badgeVariant: "success", isAvailable: true };
}
