// Pre-generated AVIF/WebP variants are served directly through <picture>.
import { cn } from "@/lib/cn";

interface ResponsiveImageProps {
  /** File base name under /public/images (without extension). */
  name: string;
  alt: string;
  width: number;
  height: number;
  className?: string;
  priority?: boolean;
}

/**
 * Renders a pre-optimized AVIF source with a WebP fallback.
 * Browsers that support neither fall back to the WebP image element.
 */
export function ResponsiveImage({
  name,
  alt,
  width,
  height,
  className,
  priority = false,
}: ResponsiveImageProps) {
  return (
    <picture className="block h-full w-full">
      <source srcSet={`/images/${name}.avif`} type="image/avif" />
      <source srcSet={`/images/${name}.webp`} type="image/webp" />
      <img
        src={`/images/${name}.webp`}
        alt={alt}
        width={width}
        height={height}
        loading={priority ? "eager" : "lazy"}
        fetchPriority={priority ? "high" : "auto"}
        decoding="async"
        className={cn("block h-full w-full object-cover", className)}
      />
    </picture>
  );
}
