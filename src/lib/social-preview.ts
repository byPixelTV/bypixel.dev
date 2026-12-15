import "server-only";
import { connection } from "next/server";

const siteLogo = {
  url: "/assets/logo/256x.png",
  width: 256,
  height: 256,
  type: "image/png",
  alt: "byPixelTV Logo",
};

const sitePreviewImage = {
  url: "https://screenshot.bypixel.dev/screenshot-rounded.png",
  width: 1600,
  height: 900,
  type: "image/png",
  alt: "Screenshot of bypixel.dev",
};

// Posts without a custom image may already have this placeholder stored in MongoDB.
export const defaultThumbnail = "https://cdn.bypixel.dev/raw/FIwMLM.png";

async function screenshotAvailable() {
  // Check at request time, even on pages that otherwise qualify for prerendering.
  await connection();
  try {
    const response = await fetch(sitePreviewImage.url, {
      method: "HEAD",
      cache: "no-store",
      signal: AbortSignal.timeout(1500),
    });
    const type = response.headers.get("content-type")?.split(";")[0].trim().toLowerCase();
    return (
      response.status === 200 &&
      type === sitePreviewImage.type &&
      response.headers.get("content-length") !== "0"
    );
  } catch {
    return false;
  }
}

export async function getSocialPreview(thumbnail?: string, title?: string) {
  if (thumbnail && thumbnail !== defaultThumbnail && thumbnail !== sitePreviewImage.url) {
    return {
      card: "summary_large_image" as const,
      images: [{ url: thumbnail, width: 1200, height: 630, alt: title }, siteLogo],
    };
  }
  if (await screenshotAvailable()) {
    return { card: "summary_large_image" as const, images: [sitePreviewImage, siteLogo] };
  }
  return { card: "summary" as const, images: [siteLogo] };
}
