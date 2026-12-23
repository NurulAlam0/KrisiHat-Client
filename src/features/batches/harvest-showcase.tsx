"use client";

// Batch photos are arbitrary API-provided URLs; the neutral placeholder
// handles missing or failed images.

import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button, ButtonLink, buttonClasses } from "@/components/ui/button";
import { Icon } from "@/components/ui/icons";
import { cn } from "@/lib/cn";
import { BatchImage } from "./batch-image";
import {
  formatAvailableKg,
  formatHarvestDate,
  formatPricePerKg,
  presentBatchStatus,
} from "./batch-display";
import { useHomeBatches } from "./home-batches-provider";
import type { HomeBatch } from "./types";

const SKELETON_CARDS = [0, 1, 2] as const;

function HarvestCard({ batch }: { batch: HomeBatch }) {
  const status = presentBatchStatus(batch);
  const detailsHref = `/batches/${encodeURIComponent(batch._id)}`;
  const harvestDate = formatHarvestDate(batch.harvestDate);

  return (
    <article className="flex h-full flex-col overflow-hidden rounded-md border border-outline-variant bg-surface-container-lowest transition-[transform,border-color] duration-state-change hover:-translate-y-0.5 hover:border-secondary motion-reduce:hover:translate-y-0">
      <div className="aspect-[4/3] w-full overflow-hidden bg-surface-container">
        <BatchImage src={batch.image} alt={batch.title} />
      </div>

      <div className="flex flex-1 flex-col gap-3 p-4 md:p-5 md:pb-0">
        <header className="flex flex-col gap-1">
          <div className="flex items-center justify-between gap-2">
            <span className="font-label text-label-sm uppercase text-secondary">
              {batch.district}
            </span>
            <Badge
              variant={status.badgeVariant}
              dot
              dotClassName="hidden md:inline-block"
            >
              {status.label}
            </Badge>
          </div>
          <h3 className="font-headline text-headline-sm text-on-surface">
            {batch.title}
          </h3>
          {batch.farmName !== "" ? (
            <p className="font-body text-body-sm text-on-surface-variant">
              {batch.farmName}
            </p>
          ) : null}
        </header>

        <div className="mt-auto grid grid-cols-2 gap-3 border-t border-outline-variant pt-2 md:pt-3">
          <div>
            <span className="block font-label text-label-sm text-on-surface-variant">
              <span className="md:hidden">Harvest Date</span>
              <span className="hidden md:inline">Expected Harvest</span>
            </span>
            <span className="font-body text-body-sm text-on-surface tabular-nums">
              {harvestDate}
            </span>
          </div>
          <div>
            <span className="block font-label text-label-sm text-on-surface-variant">
              Available
            </span>
            <span className="font-body text-body-sm text-on-surface tabular-nums">
              {formatAvailableKg(batch.availableKg)}
            </span>
          </div>
        </div>
      </div>

      <footer className="flex items-center justify-between gap-3 px-4 pb-4 pt-2 md:px-5 md:pb-5 md:pt-2">
        <div className="flex items-baseline gap-1">
          <span className="font-title text-title-lg text-primary tabular-nums">
            {formatPricePerKg(batch.pricePerKg)}
          </span>
          <span className="font-body text-body-sm text-on-surface-variant">
            / kg
          </span>
        </div>
        <Link
          href={detailsHref}
          className={buttonClasses({ variant: "outlineFill", size: "sm" })}
        >
          View Details
        </Link>
      </footer>
    </article>
  );
}

function HarvestSkeletonGrid() {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-busy="true"
      className="grid grid-cols-1 items-stretch gap-5 md:grid-cols-2 md:gap-6 lg:grid-cols-3"
    >
      <span className="sr-only">Loading harvest batches…</span>
      {SKELETON_CARDS.map((card) => (
        <div
          key={card}
          aria-hidden="true"
          className={cn(
            "flex-col overflow-hidden rounded-md border border-outline-variant bg-surface-container-lowest",
            card === 0 ? "flex" : "hidden md:flex",
          )}
        >
          <div className="aspect-[4/3] w-full animate-pulse bg-surface-container motion-reduce:animate-none" />
          <div className="flex flex-col gap-3 p-5">
            <div className="flex items-center justify-between">
              <div className="h-3.5 w-20 animate-pulse rounded-sm bg-surface-container-high motion-reduce:animate-none" />
              <div className="h-5 w-24 animate-pulse rounded-full bg-surface-container motion-reduce:animate-none" />
            </div>
            <div className="h-6 w-3/4 animate-pulse rounded-sm bg-surface-container-high motion-reduce:animate-none" />
            <div className="h-4 w-1/2 animate-pulse rounded-sm bg-surface-container motion-reduce:animate-none" />
            <div className="grid grid-cols-2 gap-3 border-t border-outline-variant pt-2">
              <div className="h-8 w-full animate-pulse rounded-sm bg-surface-container motion-reduce:animate-none" />
              <div className="h-8 w-full animate-pulse rounded-sm bg-surface-container motion-reduce:animate-none" />
            </div>
            <div className="flex items-center justify-between pt-2">
              <div className="h-6 w-20 animate-pulse rounded-sm bg-surface-container-high motion-reduce:animate-none" />
              <div className="h-9 w-28 animate-pulse rounded bg-surface-container motion-reduce:animate-none" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

function HarvestEmptyState() {
  return (
    <div className="flex flex-col items-center gap-3 rounded-md border border-outline-variant bg-surface-container-lowest p-8 text-center md:gap-4 md:p-12">
      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-surface-container-low text-secondary md:h-14 md:w-14">
        <Icon name="eco" className="h-6 w-6 md:h-7 md:w-7" />
      </div>
      <h3 className="font-headline text-headline-sm text-on-surface md:text-headline-md">
        No Harvest Batches Open Right Now
      </h3>
      <p className="max-w-md font-body text-body-sm text-on-surface-variant md:text-body-md">
        Our partner farms are preparing the next seasonal harvest. Check back
        soon for new batches opening for pre-order.
      </p>
      <ButtonLink href="/batches" size="md" className="mt-2 w-full md:w-auto">
        View All Batches
      </ButtonLink>
    </div>
  );
}

function HarvestErrorState({ onRetry }: { onRetry: () => void }) {
  return (
    <div
      role="alert"
      className="flex flex-col items-center gap-3 rounded-md border border-outline-variant bg-surface-container-lowest p-8 text-center md:gap-4 md:p-12"
    >
      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-tertiary-container text-on-tertiary-container md:h-14 md:w-14">
        <Icon name="error_outline" className="h-6 w-6 md:h-7 md:w-7" />
      </div>
      <h3 className="font-headline text-headline-sm text-on-surface md:text-headline-md">
        We Couldn&apos;t Load This Season&apos;s Harvests
      </h3>
      <p className="max-w-md font-body text-body-sm text-on-surface-variant md:text-body-md">
        The harvest listing is temporarily unavailable. Please try again in a
        moment, or browse all harvest batches.
      </p>
      <div className="mt-2 flex w-full flex-col items-stretch gap-3 sm:w-auto sm:flex-row sm:items-center">
        <Button size="md" onClick={onRetry}>
          <Icon name="refresh" className="h-[18px] w-[18px]" />
          Try Again
        </Button>
        <ButtonLink href="/batches" variant="outline" size="md">
          View All Batches
        </ButtonLink>
      </div>
    </div>
  );
}

/**
 * Homepage "What's Fresh This Season" section.
 *
 * Renders live batches from the public `GET /api/batches?limit=6` endpoint via
 * the shared typed API client. The Live/Loading/Empty switchers in the Stitch
 * export were review-only controls and are intentionally not shipped.
 */
export function HarvestShowcase() {
  const { state, retry } = useHomeBatches();

  return (
    <section
      id="harvest-batches"
      aria-labelledby="harvest-batches-heading"
      className="mx-auto w-full max-w-[1280px] scroll-mt-20 px-page-margin py-12 md:px-8 md:py-16 lg:py-20"
    >
      <div className="mb-10 flex flex-col justify-between gap-6 md:flex-row md:items-end">
        <div className="flex flex-col gap-2">
          <h2
            id="harvest-batches-heading"
            className="font-headline text-headline-lg-mobile text-on-surface md:text-headline-lg"
          >
            What&apos;s Fresh This Season
          </h2>
          <p className="font-body text-body-md text-on-surface-variant md:text-body-lg">
            Explore upcoming harvests and reserve your favourites.
          </p>
        </div>

        <div className="hidden md:flex md:flex-wrap md:items-center md:gap-4">
          <Link
            href="/batches"
            className="inline-flex items-center gap-2 font-label text-label-lg text-primary transition-colors duration-state-change hover:text-secondary"
          >
            <span>View All Harvests</span>
            <Icon name="arrow_forward" className="h-[18px] w-[18px]" />
          </Link>
        </div>
      </div>

      <div aria-live="polite">
        {state.status === "loading" ? <HarvestSkeletonGrid /> : null}

        {state.status === "error" ? <HarvestErrorState onRetry={retry} /> : null}

        {state.status === "success" && state.batches.length === 0 ? (
          <HarvestEmptyState />
        ) : null}

        {state.status === "success" && state.batches.length > 0 ? (
          <div
            id="harvest-grid-live"
            className="grid grid-cols-1 items-stretch gap-5 md:grid-cols-2 md:gap-6 lg:grid-cols-3"
          >
            {state.batches.map((batch) => (
              <HarvestCard key={batch._id} batch={batch} />
            ))}
          </div>
        ) : null}
      </div>

      <Link
        href="/batches"
        className="mt-6 flex w-full items-center justify-center rounded border border-outline-variant bg-surface-container-lowest py-3 text-center font-label text-label-lg text-primary transition-colors duration-state-change hover:bg-surface-container-low md:hidden"
      >
        View All Harvests
      </Link>
    </section>
  );
}
