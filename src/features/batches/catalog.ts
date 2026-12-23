import { BANGLADESH_DISTRICTS } from "@/lib/auth-validation";
import {
  BATCH_STATUSES,
  CROP_CATEGORIES,
  type BatchListResponse,
  type BatchStatus,
  type BatchSummary,
  type CropCategory,
} from "./types";

export const BATCHES_PER_PAGE = 9;
export const DEFAULT_BATCH_SORT = "harvest-asc";

export const BATCH_SORTS = [
  "harvest-asc",
  "price-asc",
  "price-desc",
] as const;
export type BatchSort = (typeof BATCH_SORTS)[number];

export interface BatchSearchState {
  readonly search: string;
  readonly category: CropCategory | null;
  readonly district: string | null;
  readonly sort: BatchSort;
  readonly page: number;
}

export type BatchSearchPatch = Partial<BatchSearchState>;

const categorySet = new Set<string>(CROP_CATEGORIES);
const districtSet = new Set<string>(BANGLADESH_DISTRICTS);
const sortSet = new Set<string>(BATCH_SORTS);
const statusSet = new Set<string>(BATCH_STATUSES);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim() !== "";
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function isPositiveInteger(value: unknown): value is number {
  return isFiniteNumber(value) && Number.isSafeInteger(value) && value > 0;
}

function isNonNegativeInteger(value: unknown): value is number {
  return isFiniteNumber(value) && Number.isSafeInteger(value) && value >= 0;
}

function isCropCategory(value: unknown): value is CropCategory {
  return typeof value === "string" && categorySet.has(value);
}

function isBatchStatus(value: unknown): value is BatchStatus {
  return typeof value === "string" && statusSet.has(value);
}

function isBatchSort(value: unknown): value is BatchSort {
  return typeof value === "string" && sortSet.has(value);
}

function isValidDate(value: unknown): value is string {
  return typeof value === "string" && value.trim() !== "" && !Number.isNaN(Date.parse(value));
}

function parsePage(value: string | null): number {
  if (!value || !/^[1-9]\d*$/.test(value)) return 1;
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) ? parsed : 1;
}

export function parseBatchSearchState(
  params: Pick<URLSearchParams, "get">,
): BatchSearchState {
  const search = params.get("search")?.trim() ?? "";
  const rawCategory = params.get("category");
  const rawDistrict = params.get("district");
  const rawSort = params.get("sort");

  return {
    search,
    category: rawCategory && isCropCategory(rawCategory) ? rawCategory : null,
    district: rawDistrict && districtSet.has(rawDistrict) ? rawDistrict : null,
    sort: rawSort && isBatchSort(rawSort) ? rawSort : DEFAULT_BATCH_SORT,
    page: parsePage(params.get("page")),
  };
}

export function applyBatchSearchPatch(
  current: BatchSearchState,
  patch: BatchSearchPatch,
): BatchSearchState {
  const changesFilters = Object.keys(patch).some((key) => key !== "page");
  return {
    ...current,
    ...patch,
    page: patch.page ?? (changesFilters ? 1 : current.page),
  };
}

export function serializeBatchSearchState(state: BatchSearchState): string {
  const params = new URLSearchParams();
  if (state.search !== "") params.set("search", state.search);
  if (state.category !== null) params.set("category", state.category);
  if (state.district !== null) params.set("district", state.district);
  if (state.sort !== DEFAULT_BATCH_SORT) params.set("sort", state.sort);
  if (state.page > 1) params.set("page", String(state.page));
  return params.toString();
}

export function buildBatchListQuery(state: BatchSearchState): string {
  const params = new URLSearchParams();
  if (state.search !== "") params.set("search", state.search);
  if (state.category !== null) params.set("category", state.category);
  if (state.district !== null) params.set("district", state.district);
  params.set("sort", state.sort);
  params.set("page", String(state.page));
  params.set("limit", String(BATCHES_PER_PAGE));
  return params.toString();
}

function parseBatchSummary(value: unknown): BatchSummary | null {
  if (!isRecord(value)) return null;

  const {
    _id,
    batchRef,
    cropId,
    cropName,
    category,
    title,
    description,
    image,
    district,
    harvestDate,
    totalKg,
    availableKg,
    pricePerKg,
    minOrderKg,
    deliveryCharge,
    status,
    isSoldOut,
    operatorName,
    farmName,
    operatorVerified,
    createdAt,
    updatedAt,
  } = value;

  if (
    !isNonEmptyString(_id) ||
    !isNonEmptyString(batchRef) ||
    !isNonEmptyString(cropId) ||
    !isNonEmptyString(cropName) ||
    !isCropCategory(category) ||
    !isNonEmptyString(title) ||
    typeof description !== "string" ||
    typeof image !== "string" ||
    !isNonEmptyString(district) ||
    !isValidDate(harvestDate) ||
    !isPositiveInteger(totalKg) ||
    !isNonNegativeInteger(availableKg) ||
    availableKg > totalKg ||
    !isFiniteNumber(pricePerKg) ||
    pricePerKg <= 0 ||
    !isPositiveInteger(minOrderKg) ||
    !isFiniteNumber(deliveryCharge) ||
    deliveryCharge < 0 ||
    !isBatchStatus(status) ||
    typeof isSoldOut !== "boolean" ||
    isSoldOut !== (availableKg === 0) ||
    typeof operatorName !== "string" ||
    typeof farmName !== "string" ||
    typeof operatorVerified !== "boolean" ||
    !isValidDate(createdAt) ||
    !isValidDate(updatedAt)
  ) {
    return null;
  }

  return {
    _id,
    batchRef,
    cropId,
    cropName,
    category,
    title,
    description,
    image,
    district,
    harvestDate,
    totalKg,
    availableKg,
    pricePerKg,
    minOrderKg,
    deliveryCharge,
    status,
    isSoldOut,
    operatorName,
    farmName,
    operatorVerified,
    createdAt,
    updatedAt,
  };
}

export function parseBatchListResponse(
  value: unknown,
  expectedPage: number,
  expectedLimit = BATCHES_PER_PAGE,
): BatchListResponse | null {
  if (!isRecord(value) || !Array.isArray(value.batches)) return null;
  const { total, page, limit, totalPages } = value;
  if (
    !isNonNegativeInteger(total) ||
    !isPositiveInteger(page) ||
    !isPositiveInteger(limit) ||
    !isNonNegativeInteger(totalPages) ||
    page !== expectedPage ||
    limit !== expectedLimit ||
    totalPages !== Math.ceil(total / limit) ||
    value.batches.length > limit
  ) {
    return null;
  }

  const parsedBatches = value.batches.map(parseBatchSummary);
  if (parsedBatches.some((batch) => batch === null)) return null;
  const batches = parsedBatches.filter(
    (batch): batch is BatchSummary => batch !== null,
  );
  if (batches.some((batch) => batch.status !== "open")) return null;

  return {
    batches,
    total,
    page,
    limit,
    totalPages,
  };
}

export function parseBatchDetailResponse(value: unknown): BatchSummary | null {
  if (!isRecord(value) || value.success !== true) return null;
  return parseBatchSummary(value.data);
}

export function isValidBatchIdentifier(value: string): boolean {
  return (
    /^[a-f\d]{24}$/i.test(value) ||
    /^KH-B-\d{4}-[A-Z2-7]{10}$/.test(value)
  );
}

function bangladeshDateKey(value: Date): string {
  const parts = new Intl.DateTimeFormat("en", {
    timeZone: "Asia/Dhaka",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(value);
  const part = (type: string) => parts.find((item) => item.type === type)?.value ?? "";
  return `${part("year")}-${part("month")}-${part("day")}`;
}

export function isPastHarvestDate(
  harvestDate: string,
  now: Date = new Date(),
): boolean {
  const harvest = new Date(harvestDate);
  if (Number.isNaN(harvest.getTime())) return false;
  return bangladeshDateKey(harvest) < bangladeshDateKey(now);
}

export type BatchOrderBlockReason =
  | "not-open"
  | "sold-out"
  | "past-harvest"
  | "below-minimum";

export function getBatchOrderBlockReason(
  batch: BatchSummary,
  now: Date = new Date(),
): BatchOrderBlockReason | null {
  if (batch.status !== "open") return "not-open";
  if (batch.availableKg <= 0) return "sold-out";
  if (isPastHarvestDate(batch.harvestDate, now)) return "past-harvest";
  if (batch.availableKg < batch.minOrderKg) return "below-minimum";
  return null;
}

export function validateOrderQuantity(
  value: string,
  batch: BatchSummary,
  now: Date = new Date(),
): string | null {
  const blockReason = getBatchOrderBlockReason(batch, now);
  if (blockReason === "not-open") return "This batch is no longer open for pre-order.";
  if (blockReason === "sold-out") return "This batch has sold out.";
  if (blockReason === "past-harvest") return "The harvest date has passed. Ordering is closed.";
  if (blockReason === "below-minimum") {
    return "The available quantity is below the minimum order.";
  }

  const normalized = value.trim();
  if (normalized === "") return "Enter a quantity in whole kilograms.";
  const quantity = Number(normalized);
  if (!Number.isSafeInteger(quantity)) return "Enter a quantity in whole kilograms.";
  if (quantity < batch.minOrderKg) {
    return `The minimum order is ${batch.minOrderKg} kg.`;
  }
  if (quantity > batch.availableKg) {
    return `Only ${batch.availableKg} kg are currently available.`;
  }
  return null;
}
