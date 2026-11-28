import type { Metadata } from "next";
import { requirePage } from "@/lib/server/current";
import { C } from "@/lib/server/db";
import AdminShell from "../AdminShell";

export const metadata: Metadata = { title: "Analytics", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

// Counts and averages only, computed from our own database. No tracking
// scripts, no personal data on this page.
export default async function AdminAnalytics() {
  const { actor } = await requirePage({ admin: "audit:read", next: "/admin/analytics" });
  const since = new Date(Date.now() - 30 * 86_400_000);
  const users = await C.users();
  const bookings = await C.bookings();
  const [usersTotal, usersNew, minorsNew, leads, published, byStatus, fit, topCareers] = await Promise.all([
    users.countDocuments({ deletionRequestedAt: null }),
    users.countDocuments({ createdAt: { $gte: since } }),
    users.countDocuments({ createdAt: { $gte: since }, ageBand: "15-17" }),
    users.countDocuments({ roles: "lead" }),
    (await C.listings()).countDocuments({ status: "published" }),
    bookings.aggregate([{ $match: { createdAt: { $gte: since } } }, { $group: { _id: "$status", n: { $sum: 1 } } }]).toArray(),
    (await C.reviews()).aggregate([{ $match: { createdAt: { $gte: since } } }, { $group: { _id: null, rating: { $avg: "$rating" }, fit: { $avg: "$careerFit" }, n: { $sum: 1 } } }]).toArray(),
    bookings.aggregate([
      { $match: { createdAt: { $gte: since }, status: { $in: ["confirmed", "checked_in", "completed"] } } },
      { $lookup: { from: "listings", localField: "listingId", foreignField: "_id", as: "l" } },
      { $unwind: "$l" },
      { $group: { _id: "$l.career", n: { $sum: 1 } } },
      { $sort: { n: -1 } },
      { $limit: 10 },
    ]).toArray(),
  ]);
  const status = new Map(byStatus.map((s) => [s._id as string, s.n as number]));
  const done = (status.get("completed") ?? 0) + (status.get("checked_in") ?? 0);
  const hosted = done + (status.get("no_show") ?? 0);
  const f = fit[0];
  const tiles = [
    ["People with accounts", usersTotal],
    ["New sign-ups (30 days)", usersNew],
    ["of which aged 15–17", minorsNew],
    ["Approved Leads", leads],
    ["Live listings", published],
    ["Bookings made (30 days)", [...status.values()].reduce((a, b) => a + b, 0)],
    ["Show-up rate", hosted ? `${Math.round((done / hosted) * 100)}%` : "n/a"],
    ["Average rating", f ? `${(f.rating as number).toFixed(2)} (${f.n} reviews)` : "n/a"],
    ["Average career fit", f ? (f.fit as number).toFixed(2) : "n/a"],
  ] as const;
  return (
    <AdminShell actor={actor} current="/admin/analytics">
      <h1>Analytics</h1>
      <div className="grid">{tiles.map(([l, v]) => <div key={l} className="card stack" style={{ gap: 4 }}><span className="muted">{l}</span><strong style={{ fontSize: "1.6rem" }}>{v}</strong></div>)}</div>
      <section aria-labelledby="s-h">
        <h2 id="s-h">Bookings by status (30 days)</h2>
        <div className="table-wrap"><table><thead><tr><th scope="col">Status</th><th scope="col">Count</th></tr></thead>
          <tbody>{[...status].map(([k, v]) => <tr key={k}><td>{k}</td><td>{v}</td></tr>)}</tbody></table></div>
      </section>
      <section aria-labelledby="t-h">
        <h2 id="t-h">Most-booked careers (30 days)</h2>
        <ol>{topCareers.map((c) => <li key={String(c._id)}>{String(c._id)}: {c.n as number}</li>)}</ol>
      </section>
    </AdminShell>
  );
}
