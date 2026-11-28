import type { Metadata } from "next";
import { requirePage } from "@/lib/server/current";
import { C } from "@/lib/server/db";
import { ADMIN_ROLES } from "@/lib/core/platform";
import { when } from "@/lib/server/admin";
import AdminShell from "../AdminShell";
import TeamForm from "./TeamForm";

export const metadata: Metadata = { title: "Admin team and roles", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const ROLE_HELP: Record<string, string> = {
  admin_support: "Support inbox, look up users and bookings",
  admin_safety: "SOS cases, claims, suspensions",
  admin_finance: "Payouts, refunds, invoices, finance",
  admin_content: "Moderation, drops, careers and cities, SEO, emails",
  admin_ops: "Lead approvals, organisations, bookings",
  super_admin: "Everything, including settings and this page",
};

export default async function AdminTeam() {
  const { actor } = await requirePage({ admin: "team:manage", next: "/admin/team" });
  const admins = await (await C.users()).find({ roles: { $in: [...ADMIN_ROLES] } }, { projection: { firstName: 1, email: 1, roles: 1, totpLastCounter: 1, suspendedAt: 1, createdAt: 1 } }).sort({ firstName: 1 }).toArray();
  return (
    <AdminShell actor={actor} current="/admin/team">
      <h1>Admin team and roles</h1>
      <p className="muted">Give people the fewest roles they need. Changing roles signs them out everywhere. New admins set up two-step verification at their next sign-in, so add them only when they&apos;re ready.</p>
      <div className="table-wrap"><table>
        <thead><tr><th scope="col">Name</th><th scope="col">Email</th><th scope="col">Roles</th><th scope="col">Two-step set up</th></tr></thead>
        <tbody>{admins.map((a) => (
          <tr key={a._id}><td>{a.firstName}{a.suspendedAt ? " (suspended)" : ""}</td><td>{a.email}</td><td>{a.roles.filter((r) => (ADMIN_ROLES as readonly string[]).includes(r)).join(", ")}</td><td>{a.totpLastCounter >= 0 ? "Yes" : "Not yet"}</td></tr>
        ))}</tbody>
      </table></div>
      <section className="card stack" aria-labelledby="r-h">
        <h2 id="r-h" style={{ fontSize: "1.15rem" }}>Change someone&apos;s roles</h2>
        <TeamForm roles={ADMIN_ROLES.map((r) => ({ value: r, help: ROLE_HELP[r] }))} />
      </section>
      <p className="muted">Admins listed: {admins.length}. Last checked {when(new Date())}.</p>
    </AdminShell>
  );
}
