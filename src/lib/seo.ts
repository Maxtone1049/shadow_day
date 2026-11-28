import type { Metadata } from "next";
import { normalizeOrigin } from "@/lib/core/origin";

// One helper for every public page: unique title and description, a canonical
// URL (so search engines never see duplicates), Open Graph and Twitter cards
// with an og:image, and an explicit index/noindex setting.

// A badly formatted value falls back instead of breaking every page (layout.tsx calls new URL(SITE_URL)).
export const SITE_URL = normalizeOrigin(process.env.NEXT_PUBLIC_SITE_URL) ?? "http://localhost:3000";
export const SITE_NAME = "Shadowday";
export const DEFAULT_OG_IMAGE = "/og-image.png";

export function pageMeta(input: {
  title: string;
  description: string;
  path: string;
  image?: string;
  imageAlt?: string;
  noindex?: boolean;
}): Metadata {
  const url = `${SITE_URL}${input.path === "/" ? "" : input.path}`;
  const image = input.image ?? DEFAULT_OG_IMAGE;
  const alt = input.imageAlt ?? "Shadowday: book a real day inside someone else's career";
  return {
    title: input.title,
    description: input.description.slice(0, 160),
    alternates: { canonical: url },
    robots: input.noindex ? { index: false, follow: false } : { index: true, follow: true },
    openGraph: {
      type: "website",
      siteName: SITE_NAME,
      url,
      title: input.title,
      description: input.description,
      images: [{ url: image, width: 1200, height: 630, alt }],
      locale: "en_NG",
    },
    twitter: { card: "summary_large_image", title: input.title, description: input.description, images: [image] },
  };
}
