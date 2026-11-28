import type { Metadata } from "next";
import { requirePage } from "@/lib/server/current";
import { C } from "@/lib/server/db";
import { when } from "@/lib/server/admin";
import AdminShell from "../AdminShell";
import AdminForm from "../AdminForm";
import DeleteDrop from "./DeleteDrop";

export const metadata: Metadata = { title: "Shadow Drops", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function AdminDrops() {
  const { actor } = await requirePage({ admin: "drops:manage", next: "/admin/drops" });
  const drops = await (await C.drops()).find({}).sort({ startsAt: -1 }).limit(50).toArray();
  const listings = await (await C.listings()).find({ status: "published" }, { projection: { title: 1, area: 1 } }).sort({ updatedAt: -1 }).limit(200).toArray();
  const title = new Map(listings.map((l) => [l._id, l.title]));
  const now = Date.now();
  return (
    <AdminShell actor={actor} current="/admin/drops">
      <h1>Shadow Drops</h1>
      <p className="muted">A drop features a few shadow days for a limited time on the home page and in the app. It doesn&apos;t change prices, and there are no fake countdowns or &quot;only 1 left&quot; claims.</p>
      {drops.length === 0 ? <p>No drops yet.</p> : drops.map((d) => {
        const live = d.startsAt.getTime() <= now && d.endsAt.getTime() > now;
        return (
          <article key={d._id} className="card stack">
            <h2 style={{ fontSize: "1.15rem", margin: 0 }}>{d.title} {live ? <span className="pill green">Live</span> : d.endsAt.getTime() <= now ? <span className="pill">Ended</span> : <span className="pill">Scheduled</span>}</h2>
            <p style={{ margin: 0 }}>{d.description}</p>
            <p className="muted" style={{ margin: 0 }}>{when(d.startsAt)} to {when(d.endsAt)} · {d.listingIds.map((id) => title.get(id) ?? "(no longer published)").join(", ")}</p>
            <DeleteDrop id={d._id} />
          </article>
        );
      })}
      <section className="card stack" aria-labelledby="new-h">
        <h2 id="new-h" style={{ fontSize: "1.15rem" }}>New drop</h2>
        <AdminForm path="/admin/drops" submitLabel="Create drop" fields={[
          { name: "title", label: "Title", required: true },
          { name: "description", label: "Description", type: "textarea", required: true },
          { name: "listingIds", label: "Listing IDs (comma separated)", type: "list", required: true, hint: "Pick from the list below." },
          { name: "startsAt", label: "Starts (Lagos time)", type: "datetime", required: true },
          { name: "endsAt", label: "Ends (Lagos time)", type: "datetime", required: true },
        ]} />
        <details><summary style={{ cursor: "pointer", minHeight: 32 }}>Published listings and their IDs</summary>
          <ul>{listings.map((l) => <li key={l._id}>{l.title} ({l.area}): <code>{l._id}</code></li>)}</ul>
        </details>
      </section>
    </AdminShell>
  );
}
