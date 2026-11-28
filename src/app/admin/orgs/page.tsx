import type { Metadata } from "next";
import { requirePage } from "@/lib/server/current";
import { C } from "@/lib/server/db";
import { can } from "@/lib/core/rbac";
import { peopleById, when } from "@/lib/server/admin";
import AdminShell from "../AdminShell";
import AdminForm from "../AdminForm";

export const metadata: Metadata = { title: "Schools and employers", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function AdminOrgs() {
  const { actor } = await requirePage({ admin: "org:read:any", next: "/admin/orgs" });
  const orgs = await (await C.orgs()).find({}).sort({ verifiedAt: 1, createdAt: -1 }).limit(200).toArray();
  const counts = new Map<string, number>();
  for (const r of await (await C.orgMembers()).aggregate([{ $match: { orgId: { $in: orgs.map((o) => o._id) } } }, { $group: { _id: "$orgId", n: { $sum: 1 } } }]).toArray()) counts.set(r._id as string, r.n as number);
  const owners = await peopleById(orgs.map((o) => o.createdBy), true);
  return (
    <AdminShell actor={actor} current="/admin/orgs">
      <h1>Schools and employers</h1>
      {orgs.length === 0 ? <p>No organisations yet.</p> : orgs.map((o) => (
        <article key={o._id} className="card stack">
          <h2 style={{ fontSize: "1.15rem", margin: 0 }}>{o.name} <span className="pill">{o.type}</span> {o.verifiedAt ? <span className="pill green">Verified</span> : <span className="pill red">Not verified</span>}</h2>
          <p className="muted" style={{ margin: 0 }}>
            {o.city} · <a href={o.website} target="_blank" rel="noopener noreferrer nofollow">{o.website}</a> · created {when(o.createdAt)} by {owners.get(o.createdBy)?.firstName} ({owners.get(o.createdBy)?.email}) · {counts.get(o._id) ?? 0} people · {o.packageDaysLeft} group days left
          </p>
          {can(actor, "org:verify") ? (
            <details><summary style={{ cursor: "pointer", minHeight: 32 }}>{o.verifiedAt ? "Remove verification" : "Verify"}</summary>
              <AdminForm path={`/admin/orgs/${o._id}`} submitLabel={o.verifiedAt ? "Remove verification" : "Verify organisation"} extra={{ verify: !o.verifiedAt }} fields={[{ name: "reason", label: "How you checked (e.g. called the school office, checked CAC record)", type: "textarea", required: true }]} />
            </details>
          ) : null}
        </article>
      ))}
    </AdminShell>
  );
}
