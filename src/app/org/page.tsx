import type { Metadata } from "next";
import { requirePage } from "@/lib/server/current";
import { bookingsRepo, listingsRepo } from "@/lib/server/repo";
import { orgMemberScope } from "@/lib/core/rbac";
import { listingTitles, STATUS_LABEL, formatDay } from "@/lib/server/views";
import GroupBooking from "./GroupBooking";
import Members from "./Members";
import { redirect } from "next/navigation";
import { C } from "@/lib/server/db";

export const metadata: Metadata = { title: "Organisation dashboard", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";


export default async function OrgPage() {
  const { actor } = await requirePage({ next: "/org" });
  if (!actor.orgId) redirect("/org/new");
  const org = await (await C.orgs()).findOne({ _id: actor.orgId });
  const scope = orgMemberScope(actor);
  // Record-level scope: only this organisation's members. No guardian phone numbers are loaded.
  const members = scope
    ? await (await C.orgMembers()).find(scope, { projection: { firstName: 1, className: 1, under18: 1, guardianPhoneEnc: 1, guardianLevel: 1 } }).sort({ className: 1, firstName: 1 }).limit(500).toArray()
    : [];
  const bookings = await bookingsRepo.list(actor, { orgId: actor.orgId! }, 50);
  const titles = await listingTitles(bookings);
  const listings = await listingsRepo.search({ teens: org?.type === "school", page: 1 });
  const canBook = actor.orgRole === "org_admin" || actor.orgRole === "org_teacher";

  return (
    <div className="container section stack" style={{ gap: 28 }}>
      <h1>{org?.name ?? "Your organisation"}</h1>
      <div className="grid">
        <div className="card stack"><span className="muted">Group days left in package</span><strong style={{ fontSize: "1.8rem" }}>{org?.packageDaysLeft ?? 0}</strong></div>
        <div className="card stack"><span className="muted">People</span><strong style={{ fontSize: "1.8rem" }}>{members.length}</strong></div>
        <div className="card stack"><span className="muted">Verification</span><strong>{org?.verifiedAt ? "Verified" : "In review"}</strong></div>
      </div>

      {!org?.verifiedAt ? <p className="alert" style={{ background: "#fff7ed", color: "#7c2d12" }}>We&apos;re verifying your organisation. You can add people now and book once verified.</p> : null}
      <section aria-labelledby="people-h">
        <h2 id="people-h">People</h2>
        <Members
          members={members.map((m) => ({ id: m._id, firstName: m.firstName, className: m.className, under18: !!m.under18, hasGuardianPhone: !!m.guardianPhoneEnc, guardianConfirmed: m.guardianLevel === "school_verified" || m.guardianLevel === "verified" }))}
          canEdit={actor.orgRole === "org_admin" || actor.orgRole === "org_teacher"}
          isSchool={org?.type === "school"}
        />
      </section>

      <section aria-labelledby="bk">
        <h2 id="bk">Group days</h2>
        {bookings.length === 0 ? <p>No group days yet.</p> : (
          <div className="table-wrap"><table>
            <thead><tr><th scope="col">Day</th><th scope="col">Date</th><th scope="col">People</th><th scope="col">Status</th></tr></thead>
            <tbody>{bookings.map((b) => (
              <tr key={b._id}><td>{titles.get(b.listingId)?.title ?? "Shadow day"}</td><td>{formatDay(b.startsAt)}</td><td>{b.groupSize}</td><td>{STATUS_LABEL[b.status]}</td></tr>
            ))}</tbody>
          </table></div>
        )}
      </section>

      {canBook && org?.verifiedAt ? (
        <section aria-labelledby="new">
          <h2 id="new">Book a group day</h2>
          <p className="muted">Book at least 5 days ahead. Each under-18&apos;s guardian gets a text to approve, with filming off by default.</p>
          <GroupBooking
            listings={listings.map((l) => ({ id: l._id, title: `${l.title} (${l.area}), up to ${l.maxGuests}` }))}
            members={members.map((m) => ({ id: m._id, label: `${m.firstName} · ${m.className}` }))}
          />
        </section>
      ) : null}
    </div>
  );
}
