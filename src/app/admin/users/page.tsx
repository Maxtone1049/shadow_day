import Link from "next/link";
import type { Metadata } from "next";
import { requirePage } from "@/lib/server/current";
import { C } from "@/lib/server/db";
import { can } from "@/lib/core/rbac";
import { audit } from "@/lib/server/audit";
import { when } from "@/lib/server/admin";
import { STATUS_LABEL } from "@/lib/server/views";
import AdminShell from "../AdminShell";
import AdminForm from "../AdminForm";

export const metadata: Metadata = { title: "Users and guardians", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

// Look people up by exact email only (no browsing lists of minors' accounts).
// Every lookup is recorded in the audit log.
export default async function AdminUsers({ searchParams }: { searchParams: Promise<{ email?: string }> }) {
  const { actor } = await requirePage({ admin: "user:read:any", next: "/admin/users" });
  const email = ((await searchParams).email ?? "").trim().toLowerCase().slice(0, 254);
  const user = email ? await (await C.users()).findOne({ email }, { projection: { passwordHash: 0, totpSecret: 0, phoneEnc: 0, guardianPhoneEnc: 0 } }) : null;
  if (user) await audit({ actorId: actor.id, action: "user.viewed_by_staff", targetType: "user", targetId: user._id });
  const bookings = user ? await (await C.bookings()).find({ $or: [{ guestUserId: user._id }, { leadUserId: user._id }] }, { projection: { reference: 1, status: 1, startsAt: 1, leadUserId: 1 } }).sort({ startsAt: -1 }).limit(20).toArray() : [];
  const consents = user ? await (await C.consents()).find({ childUserId: user._id }, { projection: { kind: 1, signedAt: 1, relationship: 1, filmingAllowed: 1, createdAt: 1 } }).sort({ createdAt: -1 }).limit(20).toArray() : [];
  const isAdminTarget = !!user?.roles.some((r) => r.startsWith("admin_") || r === "super_admin");
  return (
    <AdminShell actor={actor} current="/admin/users">
      <h1>Users and guardians</h1>
      <form method="get" className="row" role="search" aria-label="Find a user">
        <div className="field" style={{ flex: "1 1 280px" }}>
          <label htmlFor="email">Email address (exact)</label>
          <input id="email" name="email" type="email" defaultValue={email} required />
        </div>
        <button className="btn btn-primary" type="submit" style={{ alignSelf: "flex-end" }}>Find</button>
      </form>
      {email && !user ? <p>No account uses that email.</p> : null}
      {user ? (
        <section aria-labelledby="u-h" className="stack">
          <h2 id="u-h">{user.firstName} {user.suspendedAt ? <span className="pill red">Suspended</span> : null} {user.deletionRequestedAt ? <span className="pill">Deletion requested</span> : null}</h2>
          <div className="table-wrap"><table><tbody>
            <tr><th scope="row">Email</th><td>{user.email} {user.emailVerifiedAt ? "(verified)" : "(not verified)"}</td></tr>
            <tr><th scope="row">Age group</th><td>{user.ageBand}{user.ageBand === "15-17" ? (user.guardianVerifiedAt ? " · guardian approved" : " · waiting for guardian") : ""}</td></tr>
            <tr><th scope="row">Roles</th><td>{user.roles.join(", ") || "guest"}{user.orgRole ? ` · ${user.orgRole}` : ""}</td></tr>
            <tr><th scope="row">Joined</th><td>{when(user.createdAt)}</td></tr>
            <tr><th scope="row">Marketing</th><td>{user.marketingOptIn ? "Opted in" : "No"}</td></tr>
            <tr><th scope="row">Credit</th><td>₦{((user.creditMinor ?? 0) / 100).toLocaleString("en-NG")}</td></tr>
          </tbody></table></div>
          <h3>Bookings</h3>
          {bookings.length === 0 ? <p>None.</p> : <ul>{bookings.map((b) => <li key={b._id}><Link href={`/admin/bookings/${b._id}`}>{b.reference}</Link> · {when(b.startsAt)} · {STATUS_LABEL[b.status]}{b.leadUserId === user._id ? " · as Lead" : ""}</li>)}</ul>}
          {consents.length ? (<><h3>Guardian consents</h3><ul>{consents.map((c) => <li key={c._id}>{c.kind} · {c.signedAt ? `signed ${when(c.signedAt)} by ${c.relationship ?? "guardian"} · filming ${c.filmingAllowed ? "yes" : "no"}` : "not signed"}</li>)}</ul></>) : null}
          {can(actor, "user:suspend") && (!isAdminTarget || actor.roles.includes("super_admin")) && user._id !== actor.id ? (
            <details className="card"><summary style={{ cursor: "pointer", minHeight: 32 }}>{user.suspendedAt ? "Lift suspension" : "Suspend account"}</summary>
              <AdminForm path={`/admin/users/${user._id}/suspend`} submitLabel={user.suspendedAt ? "Lift suspension" : "Suspend and sign out everywhere"} danger={!user.suspendedAt} extra={{ suspend: !user.suspendedAt }} fields={[{ name: "reason", label: "Reason", type: "textarea", required: true }]} />
            </details>
          ) : null}
          {can(actor, "user:export") ? (
            <form method="get" action={`/api/v1/admin/users/${user._id}/export`} className="card stack">
              <h3 style={{ margin: 0 }}>Data access request</h3>
              <div className="field"><label htmlFor="exp-reason">Reason (e.g. request from guardian, ticket SUP-…)</label><input id="exp-reason" name="reason" required minLength={3} maxLength={300} /></div>
              <button className="btn btn-secondary" type="submit" style={{ alignSelf: "flex-start" }}>Download their data</button>
            </form>
          ) : null}
        </section>
      ) : null}
    </AdminShell>
  );
}
