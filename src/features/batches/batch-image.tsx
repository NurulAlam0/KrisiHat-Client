"use client";

import { useState } from "react";
import { Icon } from "@/components/ui/icons";

/**
 * Local photo used when a batch's own image is unreachable (deleted asset,
 * stale seed data or a dead external URL). Keeps cards showing real produce
 * instead of an empty placeholder box.
 */
const FALLBACK_SRC = "/images/harvest-fields.jpg";

function isSafeImageSource(source: string): boolean {
  return (
    /^https?:\/\//i.test(source) ||
    (source.startsWith("/") && !source.startsWith("//"))
  );
}

export function BatchImage({
  src,
  alt,
  className = "block h-full w-full object-cover",
}: {
  src: string;
  alt: string;
  className?: string;
}) {
  const source = src.trim();
  const [failedSources, setFailedSources] = useState<ReadonlySet<string>>(
    () => new Set<string>(),
  );

  const hasSource = source !== "" && isSafeImageSource(source);
  const primaryUsable = hasSource && !failedSources.has(source);
  const fallbackUsable = !failedSources.has(FALLBACK_SRC);
  const activeSource = primaryUsable
    ? source
    : hasSource && fallbackUsable
      ? FALLBACK_SRC
      : null;

  if (activeSource === null) {
    return (
      <div
        role="img"
        aria-label={`No photo available for ${alt}`}
        className="flex h-full w-full items-center justify-center bg-surface-container text-secondary"
      >
        <Icon name="eco" className="h-10 w-10 opacity-70" />
      </div>
    );
  }

  const handleError = () => {
    const failedSource = activeSource;
    setFailedSources((previous) => new Set(previous).add(failedSource));
  };

  return (
    // eslint-disable-next-line @next/next/no-img-element -- Public batch image origins are configured by the backend and vary at runtime.
    <img
      src={activeSource}
      alt={alt}
      loading="lazy"
      decoding="async"
      onError={handleError}
      className={className}
    />
  );
}
