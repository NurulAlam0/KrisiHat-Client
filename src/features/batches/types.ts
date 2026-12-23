/** Client-side contract for the public harvest batch endpoints. */

export const CROP_CATEGORIES = [
  "Fruit",
  "Vegetable",
  "Rice & Grain",
  "Fish",
  "Honey & Dairy",
  "Spice",
] as const;
export type CropCategory = (typeof CROP_CATEGORIES)[number];

export const BATCH_STATUSES = [
  "open",
  "dispatched",
  "delivered",
  "cancelled",
] as const;
export type BatchStatus = (typeof BATCH_STATUSES)[number];

/** Serialized Batch document as returned by `GET /api/batches`. */
export interface BatchSummary {
  readonly _id: string;
  readonly batchRef: string;
  readonly cropId: string;
  readonly cropName: string;
  readonly category: CropCategory;
  readonly title: string;
  readonly description: string;
  readonly image: string;
  readonly district: string;
  readonly harvestDate: string;
  readonly totalKg: number;
  readonly availableKg: number;
  readonly pricePerKg: number;
  readonly minOrderKg: number;
  readonly deliveryCharge: number;
  readonly status: BatchStatus;
  readonly isSoldOut: boolean;
  readonly operatorName: string;
  readonly farmName: string;
  readonly operatorVerified: boolean;
  readonly createdAt: string;
  readonly updatedAt: string;
}

/** Exact top-level response from the public `GET /api/batches` endpoint. */
export interface BatchListResponse {
  readonly batches: readonly BatchSummary[];
  readonly total: number;
  readonly page: number;
  readonly limit: number;
  readonly totalPages: number;
}

/**
 * Server model fields the homepage card relies on. Keeping this subset small
 * lets the UI tolerate additional response fields without runtime failures.
 */
export type HomeBatch = Pick<
  BatchSummary,
  | "_id"
  | "title"
  | "district"
  | "farmName"
  | "image"
  | "harvestDate"
  | "availableKg"
  | "pricePerKg"
  | "status"
>;
