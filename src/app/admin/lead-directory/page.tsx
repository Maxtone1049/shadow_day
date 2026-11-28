import Link from "next/link";
import type { Metadata } from "next";
import { requirePage } from "@/lib/server/current";
import { C } from "@/lib/server/db";
import { can } from "@/lib/core/rbac";
import AdminShell from "../AdminShell";
import AdminForm from "../AdminForm";

export const metadata: Metadata = { title: "Leads", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function LeadDirectory() {
  const { actor } = await requirePage({ admin: "user:read:any", next: "/admin/lead-directory" });
  const leads = await (await C.users()).find({ roles: "lead" }, { projection: { firstName: 1, email: 1, suspendedAt: 1, createdAt: 1 } }).sort({ createdAt: -1 }).limit(200).toArray();
  const listings = await (await C.listings()).find({ leadUserId: { $in: leads.map((l) => l._id) } }, { projection: { leadUserId: 1, title: 1, status: 1, pausedByAdmin: 1, ratingSum: 1, ratingCount: 1, slug: 1 } }).toArray();
  const byLead = new Map<string, typeof listings>();
  for (const l of listings) byLead.set(l.leadUserId, [...(byLead.get(l.leadUserId) ?? []), l]);
  const canPause = can(actor, "content:moderate") || can(actor, "lead:suspend");
  return (
    <AdminShell actor={actor} current="/admin/lead-directory">
      <h1>Leads</h1>
      {leads.length === 0 ? <p>No approved Leads yet.</p> : leads.map((u) => (
        <article key={u._id} className="card stack">
          <h2 style={{ fontSize: "1.15rem", margin: 0 }}>{u.firstName} {u.suspendedAt ? <span className="pill red">Suspended</span> : null}</h2>
          <p className="muted" style={{ margin: 0 }}>{u.email} · Lead since {u.createdAt.toISOString().slice(0, 10)} · <Link href={`/admin/users?email=${encodeURIComponent(u.email)}`}>Account</Link></p>
          <ul style={{ margin: 0 }}>
            {(byLead.get(u._id) ?? []).map((l) => (
              <li key={l._id} style={{ marginBottom: 8 }}>
                {l.status === "published" ? <Link href={`/careers/${l.slug}`}>{l.title}</Link> : l.title} · {l.status}{l.pausedByAdmin ? " (by Shadowday)" : ""} · {l.ratingCount ? `${(l.ratingSum / l.ratingCount).toFixed(1)} from ${l.ratingCount}` : "no reviews"}
                {canPause ? (
                  <details><summary style={{ cursor: "pointer", minHeight: 32 }}>{l.pausedByAdmin ? "Lift pause" : "Pause listing"}</summary>
                    <AdminForm path={`/admin/listings/${l._id}`} submitLabel={l.pausedByAdmin ? "Lift pause" : "Pause listing"} extra={{ action: l.pausedByAdmin ? "unpause" : "pause" }} fields={[{ name: "reason", label: "Reason", type: "textarea", required: true }]} />
                  </details>
                ) : null}
              </li>
            ))}
          </ul>
        </article>
      ))}
    </AdminShell>
  );
}
