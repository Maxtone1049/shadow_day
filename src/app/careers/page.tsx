import Link from "next/link";
import { pageMeta } from "@/lib/seo";
import { listingsRepo } from "@/lib/server/repo";
import { searchSchema } from "@/lib/validation";
import ListingCard from "@/components/ListingCard";
import type { ListingDoc } from "@/lib/server/db";
import { activeCities } from "@/lib/server/settings";

// Rendered per request: the CSP nonce (see middleware.ts) must be unique to each response.
export const dynamic = "force-dynamic";

export const metadata = pageMeta({
  title: "Find a career to shadow",
  description: "Browse shadow days with verified professionals in Lagos. Filter by city and teen-friendly Leads. Every price shown is the full price.",
  path: "/careers",
});

export default async function CareersPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const parsed = searchSchema.safeParse(await searchParams);
  const q = parsed.success ? parsed.data : { page: 1 as number, q: undefined, city: undefined, teens: undefined, format: undefined };
  const cities = await activeCities();
  let items: ListingDoc[] = [];
  let failed = false;
  try {
    items = await listingsRepo.search({ text: q.q, city: q.city, teens: q.teens === "1", format: q.format, page: q.page });
  } catch {
    failed = true;
  }
  return (
    <div className="container section stack">
      <h1>Find a career to shadow</h1>
      <form role="search" action="/careers" className="row" aria-label="Search shadow days">
        <div className="field" style={{ flex: "1 1 260px" }}>
          <label htmlFor="q">Career or keyword</label>
          <input id="q" name="q" defaultValue={q.q ?? ""} maxLength={80} placeholder="e.g. producer, nurse, baker" />
        </div>
        <div className="field">
          <label htmlFor="city">City</label>
          <select id="city" name="city" defaultValue={q.city ?? ""}>
            <option value="">All cities</option>
            {cities.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor="format">Format</label>
          <select id="format" name="format" defaultValue={q.format ?? ""}>
            <option value="">Virtual or in person</option>
            <option value="virtual">Virtual</option>
            <option value="physical">In person</option>
          </select>
        </div>
        <label className="check" style={{ alignSelf: "flex-end", minHeight: 48, alignItems: "center" }}>
          <input type="checkbox" name="teens" value="1" defaultChecked={q.teens === "1"} /> Teens welcome
        </label>
        <button className="btn btn-primary" style={{ alignSelf: "flex-end" }} type="submit">Search</button>
      </form>
      {failed ? <p role="alert" className="alert alert-error">We couldn&apos;t load shadow days just now. Please try again shortly.</p> : null}
      {!failed && items.length === 0 ? (
        <p>No shadow days match yet. Try another search, or <Link href="/become-a-lead">host your own career</Link>.</p>
      ) : null}
      <div className="stack">{items.map((l) => <ListingCard key={l.slug} l={l} />)}</div>
    </div>
  );
}
