"use client";

import Link from "next/link";
import Image from "next/image";
import { useRouter, useSearchParams } from "next/navigation";
import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
} from "react";
import { Badge } from "@/components/ui/badge";
import { Button, ButtonLink, buttonClasses } from "@/components/ui/button";
import { Icon } from "@/components/ui/icons";
import { cn } from "@/lib/cn";
import { publicApiRequest } from "@/lib/api-client";
import { BANGLADESH_DISTRICTS } from "@/lib/auth-validation";
import { useToast } from "@/components/ui/toast";
import {
  BATCHES_PER_PAGE,
  BATCH_SORTS,
  DEFAULT_BATCH_SORT,
  applyBatchSearchPatch,
  buildBatchListQuery,
  parseBatchListResponse,
  parseBatchSearchState,
  serializeBatchSearchState,
  type BatchSearchState,
  type BatchSort,
} from "./catalog";
import { BatchImage } from "./batch-image";
import {
  formatAvailableKg,
  formatHarvestDate,
  formatPricePerKg,
} from "./batch-display";
import type { BatchSummary, CropCategory } from "./types";
import { CROP_CATEGORIES } from "./types";
import { useDialogFocus } from "./use-dialog-focus";
import { useTranslation } from "@/i18n/use-translation";

type CatalogState =
  | { readonly status: "loading" }
  | { readonly status: "error" }
  | {
      readonly status: "success";
      readonly batches: readonly BatchSummary[];
      readonly total: number;
      readonly page: number;
      readonly totalPages: number;
    };

function isAbortError(error: unknown): boolean {
  return error instanceof DOMException && error.name === "AbortError";
}

function listingHref(state: BatchSearchState): string {
  const query = serializeBatchSearchState(state);
  return query === "" ? "/batches" : `/batches?${query}`;
}

function SearchIcon() {
  return <Icon name="search" className="h-5 w-5" />;
}

function BatchCard({ batch }: { batch: BatchSummary }) {
  const { t } = useTranslation();
  const soldOut = batch.availableKg === 0;
  const remainingPercent = Math.min(
    100,
    Math.max(0, (batch.availableKg / batch.totalKg) * 100),
  );
  const href = `/batches/${encodeURIComponent(batch._id)}`;

  return (
    <article
      className={cn(
        "flex h-full flex-col overflow-hidden rounded-md border border-outline-variant bg-surface-container-lowest",
        "transition-[transform,border-color] duration-state-change hover:-translate-y-0.5 hover:border-secondary motion-reduce:hover:translate-y-0",
        soldOut && "bg-surface-container-low opacity-85 hover:translate-y-0",
      )}
    >
      <div className="aspect-[4/3] w-full overflow-hidden bg-surface-container">
        <BatchImage
          src={batch.image}
          alt={`${batch.cropName} harvest in ${batch.district}`}
          className={cn(
            "block h-full w-full object-cover",
            soldOut && "grayscale-[35%]",
          )}
        />
      </div>

      <div className="flex flex-1 flex-col gap-3 p-4 md:p-5">
        <div className="flex items-center justify-between gap-2">
          <span className="font-label text-label-sm uppercase text-secondary">
            {batch.district}
          </span>
          <Badge variant={soldOut ? "neutral" : "success"}>
            {soldOut ? t("batches.soldOut") : t("batches.available")}
          </Badge>
        </div>

        <div>
          <h2 className="font-headline text-headline-sm text-on-surface">
            {batch.title}
          </h2>
          <p className="font-body text-body-sm text-on-surface-variant">
            {batch.cropName}
          </p>
        </div>

        <p className="flex items-center gap-1.5 font-body text-body-sm text-on-surface-variant">
          <Icon name="agriculture" className="h-4 w-4 text-secondary" />
          <span className="truncate">{batch.farmName}</span>
        </p>

        <div className="mt-auto grid grid-cols-2 gap-3 border-t border-outline-variant pt-3">
          <div>
            <span className="block font-label text-label-sm text-on-surface-variant">
              {t("batches.expectedHarvest")}
            </span>
            <span className="font-body text-body-sm tabular-nums text-on-surface">
              {formatHarvestDate(batch.harvestDate)}
            </span>
          </div>
          <div className="text-right">
            <span className="block font-label text-label-sm text-on-surface-variant">
              {t("batches.available")}
            </span>
            <span
              className={cn(
                "font-body text-body-sm tabular-nums",
                soldOut ? "text-on-surface-variant" : "text-on-surface",
              )}
            >
              {formatAvailableKg(batch.availableKg)}
            </span>
          </div>
        </div>

        <div
          role="progressbar"
          aria-label={`${batch.availableKg} ${t("batches.of")} ${batch.totalKg} ${t("batches.kilogramsAvailable")}`}
          aria-valuemin={0}
          aria-valuemax={batch.totalKg}
          aria-valuenow={batch.availableKg}
          className="h-1.5 w-full overflow-hidden rounded-full bg-surface-container"
        >
          <div
            className={cn(
              "h-full rounded-full",
              soldOut ? "bg-outline" : "bg-secondary",
            )}
            style={{ width: `${remainingPercent}%` }}
          />
        </div>

        <footer className="flex flex-col items-stretch justify-between gap-3 pt-1 md:flex-row md:items-center">
          <div className="flex items-baseline gap-1">
            <span className="font-title text-title-lg tabular-nums text-primary">
              {formatPricePerKg(batch.pricePerKg)}
            </span>
            <span className="font-body text-body-sm text-on-surface-variant">
              {t("batches.kg")}
            </span>
          </div>
          <Link
            href={href}
            className={buttonClasses({
              variant: "outlineFill",
              size: "sm",
              className: "w-full md:w-auto",
            })}
          >
            {t("batches.viewDetailsShort")}
          </Link>
        </footer>
      </div>
    </article>
  );
}

function SkeletonCard() {
  return (
    <div
      aria-hidden="true"
      className="flex flex-col overflow-hidden rounded-md border border-outline-variant bg-surface-container-lowest"
    >
      <div className="aspect-[4/3] animate-pulse bg-surface-container motion-reduce:animate-none" />
      <div className="flex flex-1 flex-col gap-3 p-5">
        <div className="flex items-center justify-between">
          <div className="h-3.5 w-20 animate-pulse rounded-sm bg-surface-container-high motion-reduce:animate-none" />
          <div className="h-5 w-20 animate-pulse rounded-full bg-surface-container motion-reduce:animate-none" />
        </div>
        <div className="h-6 w-3/4 animate-pulse rounded-sm bg-surface-container-high motion-reduce:animate-none" />
        <div className="h-4 w-1/2 animate-pulse rounded-sm bg-surface-container motion-reduce:animate-none" />
        <div className="mt-auto h-16 animate-pulse rounded-sm bg-surface-container motion-reduce:animate-none" />
      </div>
    </div>
  );
}

export function BatchListingFallback() {
  const { t } = useTranslation();
  return (
    <main id="main-content" className="flex-1">
      <section className="border-b border-outline-variant bg-surface-container-low px-page-margin py-6 md:px-8 md:py-10">
        <div className="mx-auto max-w-[1280px]">
          <span className="font-label text-label-sm uppercase tracking-wider text-tertiary">
            {t("batches.seasonalHarvestMarket")}
          </span>
          <h1 className="mt-2 font-headline text-headline-lg-mobile text-on-surface md:text-display-lg">
            {t("batches.discoverWhatsGrowing")}
          </h1>
        </div>
      </section>
      <section
        role="status"
        aria-live="polite"
        aria-busy="true"
        className="mx-auto w-full max-w-[1280px] px-page-margin py-8 md:px-8 md:py-12"
      >
        <span className="sr-only">{t("batches.loadingHarvestBatches")}</span>
        <div className="grid grid-cols-1 items-stretch gap-5 md:grid-cols-2 md:gap-6 lg:grid-cols-3">
          {Array.from({ length: 3 }, (_, index) => (
            <SkeletonCard key={index} />
          ))}
        </div>
      </section>
    </main>
  );
}

function DistrictCombobox({
  value,
  onChange,
}: {
  value: string | null;
  onChange: (value: string | null) => void;
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const wrapperRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const searchId = useId();
  const filteredDistricts = useMemo(
    () =>
      BANGLADESH_DISTRICTS.filter((district) =>
        district.toLowerCase().includes(search.trim().toLowerCase()),
      ),
    [search],
  );

  useEffect(() => {
    if (!open) return;
    inputRef.current?.focus();
    const handlePointerDown = (event: PointerEvent) => {
      if (
        event.target instanceof Node &&
        !wrapperRef.current?.contains(event.target)
      ) {
        setOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  const choose = (district: string | null) => {
    onChange(district);
    setOpen(false);
    setSearch("");
  };

  return (
    <div ref={wrapperRef} className="relative">
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
        className="flex w-full items-center justify-between gap-2 rounded border border-outline-variant bg-surface px-3.5 py-2.5 text-left font-body text-body-sm text-on-surface hover:border-primary"
      >
        <span className="truncate">
          {value ?? t("batches.all64Districts")}
        </span>
        <Icon name="expand_more" className="h-[18px] w-[18px]" />
      </button>
      {open ? (
        <div className="absolute left-0 right-0 z-30 mt-1.5 rounded-md border border-outline-variant bg-surface-container-lowest p-2 shadow-card">
          <label className="sr-only" htmlFor={searchId}>
            {t("batches.searchBangladeshDistricts")}
          </label>
          <input
            ref={inputRef}
            id={searchId}
            type="search"
            value={search}
            onChange={(event) => setSearch(event.currentTarget.value)}
            placeholder={t("batches.typeDistrictName")}
            className="w-full rounded-sm border border-outline-variant bg-surface px-3 py-1.5 font-body text-body-sm text-on-surface placeholder:text-on-surface-variant"
          />
          <ul
            role="listbox"
            aria-label={t("batches.bangladeshDistricts")}
            className="mt-1 max-h-56 overflow-y-auto"
          >
            <li role="presentation">
              <button
                type="button"
                role="option"
                aria-selected={value === null}
                onClick={() => choose(null)}
                className={cn(
                  "w-full rounded-sm px-2.5 py-1.5 text-left font-body text-body-sm",
                  value === null
                    ? "bg-secondary-container text-on-secondary-container"
                    : "text-on-surface hover:bg-surface-container-low",
                )}
              >
                {t("batches.allDistricts")}
              </button>
            </li>
            {filteredDistricts.map((district) => (
              <li key={district} role="presentation">
                <button
                  type="button"
                  role="option"
                  aria-selected={value === district}
                  onClick={() => choose(district)}
                  className={cn(
                    "w-full rounded-sm px-2.5 py-1.5 text-left font-body text-body-sm",
                    value === district
                      ? "bg-secondary-container font-bold text-on-secondary-container"
                      : "text-on-surface hover:bg-surface-container-low",
                  )}
                >
                  {district}
                </button>
              </li>
            ))}
            {filteredDistricts.length === 0 ? (
              <li className="px-2.5 py-2 font-body text-body-sm text-on-surface-variant">
                {t("batches.noDistrictsMatch")}
              </li>
            ) : null}
          </ul>
        </div>
      ) : null}
    </div>
  );
}

function CategorySelect({
  value,
  onChange,
  id,
}: {
  value: CropCategory | null;
  onChange: (value: CropCategory | null) => void;
  id: string;
}) {
  const { t } = useTranslation();
  const categoryLabels: Readonly<Record<CropCategory, string>> = {
    Fruit: t("batches.categoryFruit"),
    Vegetable: t("batches.categoryVegetable"),
    "Rice & Grain": t("batches.categoryRiceGrain"),
    Fish: t("batches.categoryFish"),
    "Honey & Dairy": t("batches.categoryHoneyDairy"),
    Spice: t("batches.categorySpice"),
  };
  return (
    <div>
      <label htmlFor={id} className="sr-only">
        {t("batches.filterByCropCategory")}
      </label>
      <select
        id={id}
        value={value ?? ""}
        onChange={(event) => {
          const next = event.currentTarget.value;
          onChange(CROP_CATEGORIES.find((category) => category === next) ?? null);
        }}
        className="w-full rounded border border-outline-variant bg-surface px-3.5 py-2.5 font-body text-body-sm text-on-surface focus:border-primary"
      >
        <option value="">{t("batches.allCategories")}</option>
        {CROP_CATEGORIES.map((category) => (
          <option key={category} value={category}>
            {categoryLabels[category]}
          </option>
        ))}
      </select>
    </div>
  );
}

function SortSelect({
  value,
  onChange,
  id,
}: {
  value: BatchSort;
  onChange: (value: BatchSort) => void;
  id: string;
}) {
  const { t } = useTranslation();
  const sortLabels: Readonly<Record<BatchSort, string>> = {
    "harvest-asc": t("batches.sortHarvestSoonest"),
    "price-asc": t("batches.sortPriceLowHigh"),
    "price-desc": t("batches.sortPriceHighLow"),
  };
  return (
    <div>
      <label htmlFor={id} className="sr-only">
        {t("batches.sortHarvestBatches")}
      </label>
      <select
        id={id}
        value={value}
        onChange={(event) => {
          const next = BATCH_SORTS.find(
            (sort) => sort === event.currentTarget.value,
          );
          if (next) onChange(next);
        }}
        className="w-full rounded border border-outline-variant bg-surface px-3.5 py-2.5 font-body text-body-sm text-on-surface focus:border-primary"
      >
        {BATCH_SORTS.map((sort) => (
          <option key={sort} value={sort}>
            {sortLabels[sort]}
          </option>
        ))}
      </select>
    </div>
  );
}

function BatchSearchInputs({
  variant,
  initialSearch,
  onSearch,
}: {
  variant: "mobile" | "desktop";
  initialSearch: string;
  onSearch: (search: string) => void;
}) {
  const { t } = useTranslation();
  const [search, setSearch] = useState(initialSearch);

  useEffect(() => {
    if (search.trim() === initialSearch) return;
    const timeout = window.setTimeout(() => onSearch(search.trim()), 350);
    return () => window.clearTimeout(timeout);
  }, [initialSearch, onSearch, search]);

  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    setSearch(event.currentTarget.value);
  };

  return variant === "mobile" ? (
      <div className="relative lg:hidden">
        <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-on-surface-variant">
          <SearchIcon />
        </span>
        <label htmlFor="mobile-batch-search" className="sr-only">
          {t("batches.searchBatchTitles")}
        </label>
        <input
          id="mobile-batch-search"
          type="search"
          value={search}
          onChange={handleChange}
          placeholder={t("batches.searchCropOrBatch")}
          className="w-full rounded border border-outline-variant bg-surface pl-11 pr-4 py-2.5 font-body text-body-md text-on-surface placeholder:text-on-surface-variant focus:border-primary"
        />
      </div>
  ) : (
      <div className="relative lg:col-span-5">
        <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-on-surface-variant">
          <SearchIcon />
        </span>
        <label htmlFor="desktop-batch-search" className="sr-only">
          {t("batches.searchBatchTitles")}
        </label>
        <input
          id="desktop-batch-search"
          type="search"
          value={search}
          onChange={handleChange}
          placeholder={t("batches.searchCropOrBatch")}
          className="w-full rounded border border-outline-variant bg-surface pl-11 pr-4 py-2.5 font-body text-body-md text-on-surface placeholder:text-on-surface-variant focus:border-primary"
        />
      </div>
  );
}

function MobileFilterSheet({
  open,
  current,
  onClose,
  onApply,
  onClear,
}: {
  open: boolean;
  current: BatchSearchState;
  onClose: () => void;
  onApply: (next: Pick<BatchSearchState, "category" | "district" | "sort">) => void;
  onClear: () => void;
}) {
  if (!open) return null;
  return (
    <MobileFilterDialog
      key={`${current.category ?? ""}|${current.district ?? ""}|${current.sort}`}
      current={current}
      onClose={onClose}
      onApply={onApply}
      onClear={onClear}
    />
  );
}

function MobileFilterDialog({
  current,
  onClose,
  onApply,
  onClear,
}: {
  current: BatchSearchState;
  onClose: () => void;
  onApply: (next: Pick<BatchSearchState, "category" | "district" | "sort">) => void;
  onClear: () => void;
}) {
  const { t } = useTranslation();
  const [draftCategory, setDraftCategory] = useState(current.category);
  const [draftDistrict, setDraftDistrict] = useState(current.district);
  const [draftSort, setDraftSort] = useState(current.sort);
  const dialogRef = useDialogFocus<HTMLDivElement>(true, onClose);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end bg-on-surface/40"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="filter-sheet-title"
        className="max-h-[85vh] w-full overflow-y-auto rounded-t-xl border-t border-outline-variant bg-surface-container-lowest p-5"
      >
        <div className="mb-4 flex items-center justify-between border-b border-outline-variant pb-3">
          <h2
            id="filter-sheet-title"
            className="font-headline text-headline-sm text-on-surface"
          >
            {t("batches.filterSortHarvests")}
          </h2>
          <button
            type="button"
            aria-label={t("batches.closeFilters")}
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded border border-outline-variant"
          >
            <Icon name="close" className="h-5 w-5" />
          </button>
        </div>

        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="mobile-category"
              className="font-label text-label-md text-on-surface"
            >
              {t("batches.category")}
            </label>
            <CategorySelect
              id="mobile-category"
              value={draftCategory}
              onChange={setDraftCategory}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-on-surface">
              {t("batches.district64")}
            </span>
            <DistrictCombobox
              value={draftDistrict}
              onChange={setDraftDistrict}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="mobile-sort-sheet"
              className="font-label text-label-md text-on-surface"
            >
              {t("batches.sortBy")}
            </label>
            <SortSelect
              id="mobile-sort-sheet"
              value={draftSort}
              onChange={setDraftSort}
            />
          </div>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-3 border-t border-outline-variant pt-4">
          <Button
            variant="outline"
            onClick={() => {
              setDraftCategory(null);
              setDraftDistrict(null);
              setDraftSort(DEFAULT_BATCH_SORT);
              onClear();
            }}
          >
            {t("batches.clearAll")}
          </Button>
          <Button
            onClick={() =>
              onApply({
                category: draftCategory,
                district: draftDistrict,
                sort: draftSort,
              })
            }
          >
            {t("batches.applyFilters")}
          </Button>
        </div>
      </div>
    </div>
  );
}

function EmptyResults({
  filtered,
  onClear,
}: {
  filtered: boolean;
  onClear: () => void;
}) {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col items-center gap-3 rounded-md border border-outline-variant bg-surface-container-lowest p-8 text-center md:gap-4 md:p-12">
      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-surface-container-low text-primary">
        <Icon name="eco" className="h-6 w-6" />
      </div>
      <h3 className="font-headline text-headline-sm text-on-surface">
        {filtered ? t("batches.noHarvestsFound") : t("batches.noHarvestBatchesOpen")}
      </h3>
      <p className="max-w-md font-body text-body-sm text-on-surface-variant">
        {filtered
          ? t("batches.tryAdjustingSearch")
          : t("batches.partnerFarmsPreparing")}
      </p>
      {filtered ? (
        <Button className="mt-1" onClick={onClear}>
          {t("batches.clearAllFilters")}
        </Button>
      ) : (
        <ButtonLink href="/" variant="outline" className="mt-1">
          {t("batches.backToHome")}
        </ButtonLink>
      )}
    </div>
  );
}

function ErrorState({ onRetry }: { onRetry: () => void }) {
  const { t } = useTranslation();
  return (
    <div
      role="alert"
      className="flex flex-col items-center gap-3 rounded-md border border-outline-variant bg-surface-container-lowest p-8 text-center md:gap-4 md:p-12"
    >
      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-tertiary-container text-on-tertiary-container">
        <Icon name="error_outline" className="h-6 w-6" />
      </div>
      <h3 className="font-headline text-headline-sm text-on-surface">
        {t("batches.weCouldntLoadHarvests")}
      </h3>
      <p className="max-w-md font-body text-body-sm text-on-surface-variant">
        {t("batches.harvestListingUnavailable")}
      </p>
      <Button onClick={onRetry}>
        <Icon name="refresh" className="h-[18px] w-[18px]" />
        {t("batches.tryAgain")}
      </Button>
    </div>
  );
}

function PageNumbers({
  page,
  totalPages,
  onChange,
}: {
  page: number;
  totalPages: number;
  onChange: (page: number) => void;
}) {
  const { t } = useTranslation();
  const visiblePages = new Set<number>([1, totalPages]);
  for (let candidate = page - 1; candidate <= page + 1; candidate += 1) {
    if (candidate > 0 && candidate <= totalPages) visiblePages.add(candidate);
  }
  const pages = Array.from(visiblePages).sort((left, right) => left - right);

  return (
    <div className="flex items-center gap-2">
      {pages.map((candidate, index) => (
        <span key={candidate} className="contents">
          {index > 0 && candidate - pages[index - 1]! > 1 ? (
            <span aria-hidden="true" className="px-1 text-on-surface-variant">
              …
            </span>
          ) : null}
          <button
            type="button"
            aria-current={candidate === page ? "page" : undefined}
            aria-label={`${t("batches.goToPage")} ${candidate}`}
            onClick={() => onChange(candidate)}
            className={cn(
              "flex h-9 min-w-9 items-center justify-center rounded border px-3 font-label text-label-md",
              candidate === page
                ? "border-primary bg-primary text-on-primary"
                : "border-outline-variant text-on-surface hover:bg-surface-container-low",
            )}
          >
            {candidate}
          </button>
        </span>
      ))}
    </div>
  );
}

function ActiveFilterChips({
  state,
  onPatch,
  onClear,
}: {
  state: BatchSearchState;
  onPatch: (patch: Partial<BatchSearchState>) => void;
  onClear: () => void;
}) {
  const { t } = useTranslation();
  const sortLabels: Readonly<Record<BatchSort, string>> = {
    "harvest-asc": t("batches.sortHarvestSoonest"),
    "price-asc": t("batches.sortPriceLowHigh"),
    "price-desc": t("batches.sortPriceHighLow"),
  };
  const categoryLabels: Readonly<Record<CropCategory, string>> = {
    Fruit: t("batches.categoryFruit"),
    Vegetable: t("batches.categoryVegetable"),
    "Rice & Grain": t("batches.categoryRiceGrain"),
    Fish: t("batches.categoryFish"),
    "Honey & Dairy": t("batches.categoryHoneyDairy"),
    Spice: t("batches.categorySpice"),
  };
  const chips: { readonly label: string; readonly patch: Partial<BatchSearchState> }[] = [];
  if (state.search !== "") chips.push({ label: `${t("batches.searchLabel")}: ${state.search}`, patch: { search: "" } });
  if (state.category) chips.push({ label: categoryLabels[state.category], patch: { category: null } });
  if (state.district) chips.push({ label: state.district, patch: { district: null } });
  if (state.sort !== DEFAULT_BATCH_SORT) {
    chips.push({ label: sortLabels[state.sort], patch: { sort: DEFAULT_BATCH_SORT } });
  }

  if (chips.length === 0) return null;

  return (
    <div className="flex items-center gap-2 overflow-x-auto pb-1 md:flex-wrap md:overflow-visible">
      <span className="shrink-0 font-body text-body-sm text-on-surface-variant">
        {t("batches.activeFilters")}
      </span>
      {chips.map((chip) => (
        <button
          key={chip.label}
          type="button"
          onClick={() => onPatch(chip.patch)}
          className="shrink-0 rounded-full bg-secondary-container px-3 py-1 font-label text-label-sm text-on-secondary-container"
        >
          {chip.label} <span aria-hidden="true">×</span>
        </button>
      ))}
      <button
        type="button"
        onClick={onClear}
        className="shrink-0 rounded px-2.5 py-1 font-label text-label-sm text-primary hover:bg-surface-container-low"
      >
        {t("batches.clearFilters")}
      </button>
    </div>
  );
}

export function HarvestBatchListing() {
  const { t } = useTranslation();
  const router = useRouter();
  const searchParams = useSearchParams();
  const searchParamString = searchParams.toString();
  const state = useMemo(
    () => parseBatchSearchState(new URLSearchParams(searchParamString)),
    [searchParamString],
  );
  const [catalogResult, setCatalogResult] = useState<{
    readonly query: string;
    readonly requestKey: number;
    readonly state: CatalogState;
  } | null>(null);
  const [requestKey, setRequestKey] = useState(0);
  const [filterSheetOpen, setFilterSheetOpen] = useState(false);
  const closeFilterSheet = useCallback(() => setFilterSheetOpen(false), []);
  const { toast } = useToast();

  const updateUrl = useCallback(
    (next: BatchSearchState, replace = false) => {
      const href = listingHref(next);
      if (replace) router.replace(href, { scroll: false });
      else router.push(href, { scroll: false });
    },
    [router],
  );

  const patchUrl = useCallback(
    (patch: Partial<BatchSearchState>, replace = false) => {
      updateUrl(applyBatchSearchPatch(state, patch), replace);
    },
    [state, updateUrl],
  );
  const commitSearch = useCallback(
    (search: string) => patchUrl({ search }, true),
    [patchUrl],
  );

  const clearFilters = useCallback(() => {
    updateUrl(
      {
        search: "",
        category: null,
        district: null,
        sort: DEFAULT_BATCH_SORT,
        page: 1,
      },
    );
    setFilterSheetOpen(false);
  }, [updateUrl]);

  useEffect(() => {
    const canonicalQuery = serializeBatchSearchState(state);
    if (searchParamString !== canonicalQuery) {
      router.replace(
        canonicalQuery === "" ? "/batches" : `/batches?${canonicalQuery}`,
        { scroll: false },
      );
    }
  }, [router, searchParamString, state]);

  const requestQuery = buildBatchListQuery(state);
  const catalog =
    catalogResult?.query === requestQuery &&
    catalogResult.requestKey === requestKey
      ? catalogResult.state
      : { status: "loading" as const };
  const requestState = useMemo(
    () => parseBatchSearchState(new URLSearchParams(requestQuery)),
    [requestQuery],
  );
  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    async function loadBatches() {
      try {
        const payload = await publicApiRequest<unknown>(
          `batches?${requestQuery}`,
          { signal: controller.signal },
        );
        if (!active) return;
        const response = parseBatchListResponse(
          payload,
          requestState.page,
          BATCHES_PER_PAGE,
        );
        if (!response) throw new Error("The batch catalog response was invalid.");

        if (requestState.page > Math.max(1, response.totalPages)) {
          const correctedState = {
            ...requestState,
            page: Math.max(1, response.totalPages),
          };
          router.replace(
            listingHref(correctedState),
            { scroll: false },
          );
          return;
        }

        setCatalogResult({
          query: requestQuery,
          requestKey,
          state: {
            status: "success",
            batches: response.batches,
            total: response.total,
            page: response.page,
            totalPages: response.totalPages,
          },
        });
        } catch (error) {
        if (!active || isAbortError(error)) return;
        toast({ variant: "error", title: t("batches.unableToLoadHarvests"), description: t("batches.pleaseTryAgainOrCheckConnection") });
        setCatalogResult({
          query: requestQuery,
          requestKey,
          state: { status: "error" },
        });
      }
    }

    void loadBatches();
    return () => {
      active = false;
      controller.abort();
    };
  }, [requestKey, requestQuery, requestState, router, t, toast]);

  const retry = useCallback(() => {
    setRequestKey((key) => key + 1);
  }, []);

  const changeCategory = (category: CropCategory | null) =>
    patchUrl({ category });
  const changeDistrict = (district: string | null) => patchUrl({ district });
  const changeSort = (sort: BatchSort) => patchUrl({ sort });
  const changePage = (page: number) => patchUrl({ page });

  const activeFilters =
    state.search !== "" ||
    state.category !== null ||
    state.district !== null ||
    state.sort !== DEFAULT_BATCH_SORT;
  const filterCount = Number(state.category !== null) + Number(state.district !== null);
  const showingStart =
    catalog.status === "success" && catalog.total > 0
      ? (catalog.page - 1) * BATCHES_PER_PAGE + 1
      : 0;
  const showingEnd =
    catalog.status === "success"
      ? Math.min(catalog.page * BATCHES_PER_PAGE, catalog.total)
      : 0;

  return (
    <>
      <main id="main-content" className="flex-1">
        <section className="border-b border-outline-variant bg-surface-container-low">
          <div className="mx-auto grid max-w-[1280px] grid-cols-1 items-center gap-6 px-page-margin py-6 md:px-8 md:py-10 lg:grid-cols-12 lg:py-12">
            <div className="flex flex-col gap-3 lg:col-span-7">
              <span className="font-label text-label-sm uppercase tracking-wider text-tertiary">
                {t("batches.seasonalHarvestMarket")}
              </span>
              <h1 className="font-headline text-headline-lg-mobile text-on-surface md:text-headline-lg lg:text-display-lg">
                {t("batches.discoverWhatsGrowing")}
              </h1>
              <p className="max-w-prose font-body text-body-sm text-on-surface-variant md:text-body-lg">
                <span className="md:hidden">
                  {t("batches.reserveSeasonalProduce")}
                </span>
                <span className="hidden md:inline">
                  {t("batches.exploreUpcomingHarvests")}
                </span>
              </p>
            </div>
            <div className="hidden md:block lg:col-span-5">
              <div className="aspect-[16/9] overflow-hidden rounded-md border border-outline-variant bg-surface-container">
                <Image
                  src="/images/harvest-fields.jpg"
                  alt={t("batches.harvestImageAlt")}
                  width={1376}
                  height={768}
                  priority
                  className="block h-full w-full object-cover"
                  sizes="(max-width: 1023px) 100vw, 42vw"
                />
              </div>
            </div>
          </div>
        </section>

        <section
          aria-label={t("batches.searchAndFilterHarvests")}
          className="mx-auto max-w-[1280px] px-page-margin pb-5 pt-6 md:px-8 md:pb-6 md:pt-10"
        >
          <div className="flex flex-col gap-4 rounded-md border border-outline-variant bg-surface-container-lowest p-4 lg:p-5">
            <BatchSearchInputs
              variant="mobile"
              key={state.search}
              initialSearch={state.search}
              onSearch={commitSearch}
            />

            <div className="grid grid-cols-2 gap-3 lg:hidden">
              <Button
                variant="neutral"
                onClick={() => setFilterSheetOpen(true)}
                className="w-full px-3"
              >
                <Icon name="tune" className="h-[18px] w-[18px]" />
                {t("batches.filters")}{filterCount > 0 ? ` (${filterCount})` : ""}
              </Button>
              <SortSelect
                id="mobile-sort"
                value={state.sort}
                onChange={changeSort}
              />
            </div>

            <div className="hidden gap-3 lg:grid lg:grid-cols-12 lg:items-center">
              <BatchSearchInputs
                variant="desktop"
                key={state.search}
                initialSearch={state.search}
                onSearch={commitSearch}
              />
              <div className="lg:col-span-2">
                <CategorySelect
                  id="desktop-category"
                  value={state.category}
                  onChange={changeCategory}
                />
              </div>
              <div className="lg:col-span-3">
                <DistrictCombobox
                  value={state.district}
                  onChange={changeDistrict}
                />
              </div>
              <div className="lg:col-span-2">
                <SortSelect
                  id="desktop-sort"
                  value={state.sort}
                  onChange={changeSort}
                />
              </div>
            </div>

            <div className="flex flex-col gap-3 border-t border-outline-variant pt-3 md:flex-row md:items-center md:justify-between">
              <ActiveFilterChips
                state={state}
                onPatch={(patch) => patchUrl(patch)}
                onClear={clearFilters}
              />
              <span className="shrink-0 font-body text-body-sm tabular-nums text-on-surface-variant">
                {catalog.status === "success"
                  ? `${t("batches.showing")} ${showingStart}–${showingEnd} ${t("batches.of")} ${catalog.total} ${t("batches.harvests")}`
                  : catalog.status === "loading"
                    ? t("batches.loadingHarvests")
                    : t("batches.harvestResultsUnavailable")}
              </span>
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-[1280px] px-page-margin pb-12 pt-2 md:px-8 md:pb-16">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
            <h2 className="font-headline text-headline-md text-on-surface md:text-headline-lg">
              {t("batches.availableHarvests")}
            </h2>
            {catalog.status === "success" ? (
              <span className="font-body text-body-sm tabular-nums text-on-surface-variant">
                {catalog.total} {t("batches.results")}
              </span>
            ) : null}
          </div>

          {catalog.status === "loading" ? (
            <div
              role="status"
              aria-live="polite"
              aria-busy="true"
              className="grid grid-cols-1 items-stretch gap-5 md:grid-cols-2 md:gap-6 lg:grid-cols-3"
            >
              <span className="sr-only">{t("batches.loadingHarvestBatches")}</span>
              {Array.from({ length: 3 }, (_, index) => (
                <SkeletonCard key={index} />
              ))}
            </div>
          ) : null}

          {catalog.status === "error" ? <ErrorState onRetry={retry} /> : null}

          {catalog.status === "success" && catalog.batches.length === 0 ? (
            <EmptyResults filtered={activeFilters} onClear={clearFilters} />
          ) : null}

          {catalog.status === "success" && catalog.batches.length > 0 ? (
            <div className="grid grid-cols-1 items-stretch gap-5 md:grid-cols-2 md:gap-6 lg:grid-cols-3">
              {catalog.batches.map((batch) => (
                <BatchCard key={batch._id} batch={batch} />
              ))}
            </div>
          ) : null}

          {catalog.status === "success" && catalog.totalPages > 0 ? (
            <nav
              aria-label={t("batches.harvestBatchesPagination")}
              className="mt-8 border-t border-outline-variant pt-4"
            >
              <div className="hidden items-center justify-between gap-4 md:flex">
                <span className="font-body text-body-sm tabular-nums text-on-surface-variant">
                  {t("batches.showing")} {showingStart}–{showingEnd} {t("batches.of")} {catalog.total}
                </span>
                <div className="flex items-center gap-2">
                  <Button
                    variant="neutral"
                    size="sm"
                    disabled={catalog.page <= 1}
                    onClick={() => changePage(catalog.page - 1)}
                  >
                    {t("batches.previous")}
                  </Button>
                  <PageNumbers
                    page={catalog.page}
                    totalPages={catalog.totalPages}
                    onChange={changePage}
                  />
                  <Button
                    variant="neutral"
                    size="sm"
                    disabled={catalog.page >= catalog.totalPages}
                    onClick={() => changePage(catalog.page + 1)}
                  >
                    {t("batches.next")}
                  </Button>
                </div>
              </div>
              <div className="flex items-center justify-between gap-3 md:hidden">
                <Button
                  variant="neutral"
                  size="sm"
                  disabled={catalog.page <= 1}
                  onClick={() => changePage(catalog.page - 1)}
                >
                  {t("batches.previous")}
                </Button>
                <span className="font-body text-body-sm tabular-nums text-on-surface">
                  {t("batches.pageOf")} {catalog.page} {t("batches.pageOfTotal")} {catalog.totalPages}
                </span>
                <Button
                  variant="neutral"
                  size="sm"
                  disabled={catalog.page >= catalog.totalPages}
                  onClick={() => changePage(catalog.page + 1)}
                >
                  {t("batches.next")}
                </Button>
              </div>
            </nav>
          ) : null}
        </section>
      </main>

      <MobileFilterSheet
        open={filterSheetOpen}
        current={state}
        onClose={closeFilterSheet}
        onClear={clearFilters}
        onApply={(next) => {
          patchUrl(next);
          setFilterSheetOpen(false);
        }}
      />
    </>
  );
}
