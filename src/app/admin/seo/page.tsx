import Link from "next/link";
import type { Metadata } from "next";
import { requirePage } from "@/lib/server/current";
import { currentSitemap } from "@/lib/server/sitemap";
import { SITE_URL } from "@/lib/seo";
import AdminShell from "../AdminShell";
import RebuildSitemap from "./RebuildSitemap";

export const metadata: Metadata = { title: "SEO and sitemap", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function AdminSeo() {
  const { actor } = await requirePage({ admin: "seo:manage", next: "/admin/seo" });
  const s = await currentSitemap();
  return (
    <AdminShell actor={actor} current="/admin/seo">
      <h1>SEO and sitemap</h1>
      {process.env.ALLOW_INDEXING !== "true" ? (
        <p className="alert alert-error" role="alert">
          Search engines are blocked on this deployment (ALLOW_INDEXING is not &quot;true&quot;). That is correct for staging. On the live site, set ALLOW_INDEXING=true and redeploy, or Google will not show the site.
        </p>
      ) : null}
      <section className="card stack" aria-labelledby="sm">
        <h2 id="sm" style={{ fontSize: "1.2rem" }}>sitemap.xml</h2>
        <p style={{ margin: 0 }}>
          {s ? <>Last built {new Intl.DateTimeFormat("en-NG", { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Lagos" }).format(s.builtAt)} with {s.urlCount} URLs.</> : "Not built yet."}{" "}
          <a href={`${SITE_URL}/sitemap.xml`} target="_blank" rel="noopener">View sitemap</a>
        </p>
        <RebuildSitemap />
        <p className="muted" style={{ margin: 0 }}>Rebuilding includes every published Lead page. Then resubmit it in Google Search Console (Sitemaps).</p>
      </section>
      <section aria-labelledby="gsc">
        <h2 id="gsc">Search Console checklist</h2>
        <ol>
          <li>Add the property for {SITE_URL} in Google Search Console.</li>
          <li>Choose the HTML tag method and put the code in the <code>NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION</code> setting, then redeploy and press Verify.</li>
          <li>Submit <code>{SITE_URL}/sitemap.xml</code> under Sitemaps.</li>
          <li>Check Pages and Core Web Vitals reports weekly.</li>
        </ol>
        <p>Full guide in <code>docs/SEO_CHECKLIST.md</code>. <Link href="/robots.txt">View robots.txt</Link>.</p>
      </section>
    </AdminShell>
  );
}
