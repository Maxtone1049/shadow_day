import Link from "next/link";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { requirePage } from "@/lib/server/current";
import { C } from "@/lib/server/db";
import { latestApplication } from "@/lib/server/lead";
import { formatMoney } from "@/lib/core/money";
import LeadNav from "../LeadNav";
import ListingStatus from "./ListingStatus";

export const metadata: Metadata = { title: "My listings", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const LABEL: Record<string, string> = { published: "Live", pending: "Waiting for approval", paused: "Paused", draft: "Draft" };

export default async function MyListings() {
  const { actor } = await requirePage({ next: "/lead/listings" });
  const approved = actor.roles.includes("lead");
  if (!approved) {
    const app = await latestApplication(actor.id);
    if (!app || !["pending", "info_requested"].includes(app.status)) redirect("/lead/apply");
  }
  const listings = await (await C.listings()).find({ leadUserId: actor.id }).sort({ updatedAt: -1 }).limit(20).toArray();
  const max = approved ? 5 : 1;
  return (
    <div className="container section stack" style={{ gap: 24 }}>
      <LeadNav current="/lead/listings" approved={approved} />
      <h1>My listings</h1>
      {!approved ? <p className="alert" style={{ background: "#fff7ed", color: "#7c2d12" }}>Your listing goes live when your application is approved.</p> : null}
      {listings.length < max ? <Link href="/lead/listings/new" className="btn btn-primary" style={{ alignSelf: "flex-start" }}>Create a listing</Link> : null}
      {listings.length === 0 ? <p>No listings yet.</p> : (
        <ul className="stack" style={{ listStyle: "none", padding: 0 }}>
          {listings.map((l) => (
            <li key={l._id} className="card stack">
              <h2 style={{ fontSize: "1.2rem", margin: 0 }}>{l.title}</h2>
              <span className="muted">{LABEL[l.status] ?? l.status}{l.pausedByAdmin ? " by Shadowday" : ""} · {formatMoney(l.priceMinor, l.currency)} · {l.ratingCount} reviews</span>
              <div className="row">
                <Link href={`/lead/listings/${l._id}`}>Edit<span className="sr-only"> {l.title}</span></Link>
                {l.status === "published" ? <Link href={`/careers/${l.slug}`}>View public page</Link> : null}
                {approved && (l.status === "published" || (l.status === "paused" && !l.pausedByAdmin)) ? <ListingStatus id={l._id} status={l.status} /> : null}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
