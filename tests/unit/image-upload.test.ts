import test from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import {
  ACCEPTED_IMAGE_TYPES,
  isAcceptedImageSize,
  isAcceptedImageType,
  MAX_IMAGE_BYTES,
  parseUploadedUrl,
} from "../../src/lib/image-upload";
import { ImageUploadField } from "../../src/components/ui/image-upload-field";

test("only JPEG, PNG, WebP and GIF uploads are accepted", () => {
  assert.deepEqual([...ACCEPTED_IMAGE_TYPES], ["image/jpeg", "image/png", "image/webp", "image/gif"]);
  for (const type of ACCEPTED_IMAGE_TYPES) {
    assert.equal(isAcceptedImageType(type), true);
  }
  assert.equal(isAcceptedImageType("image/bmp"), false);
  assert.equal(isAcceptedImageType("image/svg+xml"), false);
  assert.equal(isAcceptedImageType(""), false);
});

test("image size limits mirror the 2 MB server cap", () => {
  assert.equal(MAX_IMAGE_BYTES, 2 * 1024 * 1024);
  assert.equal(isAcceptedImageSize(MAX_IMAGE_BYTES), true);
  assert.equal(isAcceptedImageSize(MAX_IMAGE_BYTES + 1), false);
  assert.equal(isAcceptedImageSize(0), false);
  assert.equal(isAcceptedImageSize(Number.NaN), false);
});

test("parseUploadedUrl extracts only a non-empty URL from the response envelope", () => {
  assert.equal(
    parseUploadedUrl({ success: true, data: { url: "http://localhost:5000/uploads/img-1.png" } }),
    "http://localhost:5000/uploads/img-1.png",
  );
  assert.equal(parseUploadedUrl({ success: true, data: {} }), null);
  assert.equal(parseUploadedUrl({ data: { url: "" } }), null);
  assert.equal(parseUploadedUrl({ data: { url: 42 } }), null);
  assert.equal(parseUploadedUrl({ success: true }), null);
  assert.equal(parseUploadedUrl(null), null);
  assert.equal(parseUploadedUrl("uploads/img-1.png"), null);
});

test("ImageUploadField renders the upload control without a value", () => {
  const html = renderToString(
    createElement(ImageUploadField, {
      label: "Batch Image",
      value: "",
      onChange: () => {},
      required: true,
      hint: "Upload the harvest photo.",
    }),
  );
  assert.match(html, /Batch Image/);
  assert.match(html, /Upload image/);
  assert.match(html, /Upload the harvest photo\./);
  assert.equal(html.includes("Remove"), false);
  assert.equal(html.includes("type=\"file\""), true);
});

test("ImageUploadField shows the stored URL and a remove action once uploaded", () => {
  const html = renderToString(
    createElement(ImageUploadField, {
      label: "Crop Image",
      value: "http://localhost:5000/uploads/img-9.webp",
      onChange: () => {},
    }),
  );
  assert.match(html, /http:\/\/localhost:5000\/uploads\/img-9\.webp/);
  assert.match(html, /Replace image/);
  assert.match(html, /Remove/);
});
