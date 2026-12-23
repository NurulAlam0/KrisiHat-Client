"use client";

import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icons";
import { protectedApiRequest } from "@/lib/api-client";
import { cn } from "@/lib/cn";
import {
  isAcceptedImageSize,
  isAcceptedImageType,
  MAX_IMAGE_BYTES,
  parseUploadedUrl,
  readFileAsDataUrl,
} from "@/lib/image-upload";

interface ImageUploadFieldProps {
  readonly label: string;
  /** Current image URL ("" when nothing has been uploaded yet). */
  readonly value: string;
  readonly onChange: (url: string) => void;
  readonly required?: boolean;
  readonly hint?: string;
  readonly disabled?: boolean;
  readonly className?: string;
}

/**
 * Replaces the old free-text image URL inputs: pick a file, it uploads to
 * `POST /api/uploads`, and the returned public URL is handed back through
 * `onChange` so existing form state keeps working unchanged.
 */
export function ImageUploadField({
  label,
  value,
  onChange,
  required = false,
  hint,
  disabled = false,
  className,
}: ImageUploadFieldProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [failedUrl, setFailedUrl] = useState<string | null>(null);

  const startUpload = async (file: File | undefined) => {
    if (!file || uploading) return;
    setError(null);
    if (!isAcceptedImageType(file.type)) {
      setError("Choose a JPEG, PNG, WebP or GIF image.");
      return;
    }
    if (!isAcceptedImageSize(file.size)) {
      setError(`Image must be ${MAX_IMAGE_BYTES / (1024 * 1024)} MB or smaller.`);
      return;
    }
    setUploading(true);
    try {
      const dataUrl = await readFileAsDataUrl(file);
      const payload = await protectedApiRequest<unknown>("uploads", {
        method: "POST",
        body: { dataUrl },
      });
      const url = parseUploadedUrl(payload);
      if (url === null) throw new Error("The server returned an incomplete upload response.");
      setFailedUrl(null);
      onChange(url);
    } catch (cause) {
      setError(
        cause instanceof Error && cause.message.trim() !== ""
          ? cause.message
          : "The image could not be uploaded. Please try again.",
      );
    } finally {
      setUploading(false);
      if (fileInputRef.current !== null) fileInputRef.current.value = "";
    }
  };

  const remove = () => {
    onChange("");
    setFailedUrl(null);
    setError(null);
  };

  const showPreview = value !== "" && failedUrl !== value;

  return (
    <div className={cn("flex flex-col gap-1.5", className)} aria-required={required || undefined}>
      <span className="font-label text-label-md">
        {label}
        {required ? <span className="text-error"> *</span> : null}
      </span>
      <div className="flex items-start gap-3">
        <span className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded border border-outline-variant bg-surface-container">
          {showPreview ? (
            // eslint-disable-next-line @next/next/no-img-element -- Uploaded image URLs come from the API at runtime, so next/image cannot optimise them.
            <img
              src={value}
              alt=""
              className="h-full w-full object-cover"
              onError={() => setFailedUrl(value)}
            />
          ) : (
            <Icon name="image" className="h-6 w-6 text-on-surface-variant" />
          )}
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={disabled || uploading}
              onClick={() => fileInputRef.current?.click()}
            >
              <Icon name="upload" className="h-[18px] w-[18px]" />
              {uploading ? "Uploading…" : value !== "" ? "Replace image" : "Upload image"}
            </Button>
            {value !== "" ? (
              <Button type="button" variant="outline" size="sm" disabled={disabled || uploading} onClick={remove}>
                Remove
              </Button>
            ) : null}
          </div>
          {value !== "" ? (
            <p className="truncate font-body text-body-sm text-on-surface-variant" title={value}>
              {value}
            </p>
          ) : null}
          {hint !== undefined ? (
            <p className="font-body text-body-sm text-on-surface-variant">{hint}</p>
          ) : null}
          {error !== null ? (
            <p role="alert" className="font-body text-body-sm text-error">
              {error}
            </p>
          ) : null}
        </div>
      </div>
      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif"
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        disabled={disabled}
        onChange={(event) => void startUpload(event.target.files?.[0])}
      />
    </div>
  );
}
