import "server-only";
import { col, C } from "./db";
import { env } from "./env";

// sitemap.xml is rebuilt when an admin presses "Rebuild sitemap" (and after
// each listing is published). The latest version is stored in the database
// and served at /sitemap.xml.

export const STATIC_PAGES: { path: string; priority: number; changefreq: string }[] = [
  { path: "/", priority: 1.0, changefreq: "weekly" },
  { path: "/careers", priority: 0.9, changefreq: "daily" },
  { path: "/for-schools", priority: 0.8, changefreq: "monthly" },
  { path: "/for-employers", priority: 0.8, changefreq: "monthly" },
  { path: "/become-a-lead", priority: 0.8, changefreq: "monthly" },
  { path: "/safety", priority: 0.7, changefreq: "monthly" },
  { path: "/about", priority: 0.6, changefreq: "yearly" },
  { path: "/contact", priority: 0.5, changefreq: "yearly" },
  { path: "/legal/privacy", priority: 0.3, changefreq: "yearly" },
  { path: "/legal/terms", priority: 0.3, changefreq: "yearly" },
  { path: "/legal/refunds", priority: 0.3, changefreq: "yearly" },
  { path: "/legal/cookies", priority: 0.3, changefreq: "yearly" },
  { path: "/legal/parental-consent", priority: 0.3, changefreq: "yearly" },
  { path: "/legal/data-deletion", priority: 0.3, changefreq: "yearly" },
  { path: "/legal/licenses", priority: 0.2, changefreq: "yearly" },
];

type SitemapDoc = { _id: "current"; xml: string; urlCount: number; builtAt: Date; builtBy: string | null };

function esc(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");
}

export async function buildSitemap(builtBy: string | null): Promise<{ urlCount: number; builtAt: Date }> {
  const origin = env().APP_ORIGIN.replace(/\/$/, "");
  const today = new Date().toISOString().slice(0, 10);
  const urls: string[] = STATIC_PAGES.map(
    (p) => `<url><loc>${esc(origin + p.path)}</loc><lastmod>${today}</lastmod><changefreq>${p.changefreq}</changefreq><priority>${p.priority.toFixed(1)}</priority></url>`,
  );
  const listings = await (await C.listings())
    .find({ status: "published" }, { projection: { slug: 1, updatedAt: 1 } })
    .limit(45_000)
    .toArray();
  for (const l of listings) {
    urls.push(`<url><loc>${esc(`${origin}/careers/${l.slug}`)}</loc><lastmod>${l.updatedAt.toISOString().slice(0, 10)}</lastmod><changefreq>weekly</changefreq><priority>0.8</priority></url>`);
  }
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join("\n")}\n</urlset>\n`;
  const builtAt = new Date();
  const c = await col<SitemapDoc>("seo");
  await c.replaceOne({ _id: "current" }, { xml, urlCount: urls.length, builtAt, builtBy }, { upsert: true });
  return { urlCount: urls.length, builtAt };
}

export async function currentSitemap(): Promise<SitemapDoc | null> {
  return (await col<SitemapDoc>("seo")).findOne({ _id: "current" });
}
