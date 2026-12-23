"use client";

import { findNextHarvestDate } from "./batch-display";
import { useHomeBatches } from "./home-batches-provider";

interface SnapshotValue {
  readonly label: string;
  readonly value: string;
  readonly loading?: boolean;
}

interface SnapshotContent {
  readonly statusLabel: string;
  readonly primary: SnapshotValue;
  readonly secondary: SnapshotValue;
}

/*
 * The Stitch export hardcoded "Summer Harvest 2026 / Live / 6 Districts /
 * 10 Jun". Those figures cannot be verified before launch, so the card keeps
 * the exact layout while deriving its numbers from the live batches response
 * and falling back to non-numeric, always-true copy when nothing is loaded.
 */
const FALLBACK_CONTENT: SnapshotContent = {
  statusLabel: "Pre-Order",
  primary: { label: "Sourcing", value: "Farm Direct" },
  secondary: { label: "Delivery", value: "To Your Door" },
};

const LOADING_CONTENT: SnapshotContent = {
  statusLabel: "Loading",
  primary: { label: "Open Batches", value: "", loading: true },
  secondary: { label: "Next Harvest", value: "", loading: true },
};

function ValueText({
  item,
  className,
}: {
  item: SnapshotValue;
  className: string;
}) {
  if (item.loading) {
    return (
      <span
        aria-hidden="true"
        className="mt-1 block h-[22px] w-20 animate-pulse rounded-sm bg-surface-container-high motion-reduce:animate-none"
      />
    );
  }
  return <span className={`${className} tabular-nums`}>{item.value}</span>;
}

/** Overlapping availability card shown with the homepage hero photograph. */
export function HeroHarvestCard() {
  const { state } = useHomeBatches();

  let content: SnapshotContent;
  if (state.status === "loading") {
    content = LOADING_CONTENT;
  } else if (state.status === "success" && state.batches.length > 0) {
    const nextHarvest = findNextHarvestDate(state.batches);
    content = {
      statusLabel: "Live",
      primary: {
        label: "Open Batches",
        value: String(state.total),
      },
      secondary: nextHarvest
        ? { label: "Next Harvest", value: nextHarvest }
        : FALLBACK_CONTENT.secondary,
    };
  } else {
    content = FALLBACK_CONTENT;
  }

  return (
    <div className="rounded-md border border-outline-variant bg-surface-container-lowest p-4 shadow-card lg:absolute lg:-bottom-6 lg:-left-6 lg:mt-0 lg:max-w-xs">
      {/* Mobile snapshot */}
      <div className="flex items-center justify-between gap-4 md:hidden">
        <div>
          <span className="block font-label text-label-sm uppercase text-secondary">
            {content.primary.label}
          </span>
          <ValueText
            item={content.primary}
            className="font-title text-title-md text-on-surface"
          />
        </div>
        <div className="text-right">
          <span className="block font-label text-label-sm uppercase text-on-surface-variant">
            {content.secondary.label}
          </span>
          <ValueText
            item={content.secondary}
            className="font-title text-title-md text-primary"
          />
        </div>
      </div>

      {/* Desktop / tablet snapshot */}
      <div className="hidden md:block">
        <div className="flex items-center justify-between gap-4 border-b border-outline-variant pb-2">
          <span className="font-label text-label-sm uppercase text-secondary">
            Seasonal Harvests
          </span>
          <span className="inline-flex items-center gap-1.5 font-label text-label-sm text-primary">
            <span
              aria-hidden="true"
              className="h-2 w-2 rounded-full bg-secondary"
            />
            <span>{content.statusLabel}</span>
          </span>
        </div>
        <div className="grid grid-cols-2 gap-4 pt-2.5">
          <div>
            <span className="block font-body text-body-sm text-on-surface-variant">
              {content.primary.label}
            </span>
            <ValueText
              item={content.primary}
              className="font-title text-title-lg text-on-surface"
            />
          </div>
          <div>
            <span className="block font-body text-body-sm text-on-surface-variant">
              {content.secondary.label}
            </span>
            <ValueText
              item={content.secondary}
              className="font-title text-title-lg text-primary"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
