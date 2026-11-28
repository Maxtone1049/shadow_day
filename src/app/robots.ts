import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/seo";
import { NOINDEX_PREFIXES } from "@/lib/core/headers";

// robots.txt: public pages are open to search engines; private areas are not.
// Note: robots.txt is public, so it never lists secret paths. Private pages are
// also protected by login and the noindex header, not by robots.txt alone.
export default function robots(): MetadataRoute.Robots {
  // Only the live site is indexed. Staging must leave ALLOW_INDEXING unset.
  const isProd = process.env.NODE_ENV === "production" && process.env.ALLOW_INDEXING === "true" && SITE_URL.startsWith("https://");
  return {
    rules: isProd
      ? [{ userAgent: "*", allow: "/", disallow: NOINDEX_PREFIXES.map((p) => `${p}/`) }]
      : [{ userAgent: "*", disallow: "/" }], // keep staging/dev sites out of Google
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
