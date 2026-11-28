import { NextResponse } from "next/server";
import { buildSitemap, currentSitemap } from "@/lib/server/sitemap";

// Serves the sitemap last built from Admin > SEO ("Rebuild sitemap").
// If none has been built yet, it builds one now.
export const dynamic = "force-dynamic";

export async function GET() {
  let doc = await currentSitemap();
  if (!doc) {
    await buildSitemap(null);
    doc = await currentSitemap();
  }
  return new NextResponse(doc?.xml ?? "", {
    headers: { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, max-age=3600" },
  });
}
