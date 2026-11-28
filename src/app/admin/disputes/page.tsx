import Link from "next/link";
import type { Metadata } from "next";
import { requirePage } from "@/lib/server/current";
import { C } from "@/lib/server/db";
import { peopleById, when } from "@/lib/server/admin";
import { formatMoney } from "@/lib/core/money";
import AdminShell from "../AdminShell";
import AdminForm from "../AdminForm";

export const metadata: Metadata = { title: "Reports and disputes", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const REASON: Record<string, string> = { not_as_described: "Very different from the description", lead_no_show: "Lead didn't turn up", cut_short: "Day cut short", safety: "Felt unsafe", other: "Other" };

export default async function AdminDisputes() {
  const { actor } = await requirePage({ admin: "booking:refund", next: "/admin/disputes" });
  const disputes = await (await C.disputes()).find({}).sort({ status: 1, createdAt: 1 }).limit(100).toArray();
  const bookings = await (await C.bookings()).find({ _id: { $in: disputes.map((d) => d.bookingId) } }, { projection: { reference: 1, priceMinor: 1, refundedMinor: 1, refundDueMinor: 1, paidAt: 1, currency: 1 } }).toArray();
  const bmap = new Map(bookings.map((b) => [b._id, b]));
  const people = await peopleById([...disputes.map((d) => d.guestUserId), ...disputes.map((d) => d.leadUserId)]);
  const open = disputes.filter((d) => d.status === "open");
  return (
    <AdminShell actor={actor} current="/admin/disputes">
      <h1>Reports and disputes</h1>
      <p className="muted">Guests can report a problem up to 7 days after a day. The Lead&apos;s payout for that day is held until you resolve it. Content reports (messages, reviews, listings) are in <Link href="/admin/moderation">Moderation</Link>.</p>
      <h2>Open <span className={`pill${open.length ? " red" : ""}`}>{open.length}</span></h2>
      {open.length === 0 ? <p>None open.</p> : open.map((d) => {
        const b = bmap.get(d.bookingId);
        const refundable = b?.paidAt ? b.priceMinor - (b.refundedMinor ?? 0) - (b.refundDueMinor ?? 0) : 0;
        return (
          <article key={d._id} className="card stack">
            <h3 style={{ margin: 0 }}>{REASON[d.reason]} · <Link href={`/admin/bookings/${d.bookingId}`}>{b?.reference ?? "booking"}</Link></h3>
            <p className="muted" style={{ margin: 0 }}>From {people.get(d.guestUserId)?.firstName ?? "guest"} about Lead {people.get(d.leadUserId)?.firstName ?? ""} · {when(d.createdAt)}</p>
            <p style={{ margin: 0, whiteSpace: "pre-wrap" }}>{d.details}</p>
            <AdminForm path={`/admin/disputes/${d._id}`} submitLabel="Resolve" fields={[
              { name: "refundMinor", label: `Refund to guest (₦, up to ${formatMoney(refundable, "NGN")})`, type: "money", defaultValue: 0 },
              { name: "resolution", label: "Resolution (emailed to the guest)", type: "textarea", required: true },
            ]} />
          </article>
        );
      })}
      <h2>Resolved</h2>
      <div className="table-wrap"><table>
        <thead><tr><th scope="col">Booking</th><th scope="col">Reason</th><th scope="col">Outcome</th><th scope="col">Refund</th><th scope="col">Resolved</th></tr></thead>
        <tbody>{disputes.filter((d) => d.status !== "open").slice(0, 50).map((d) => (
          <tr key={d._id}><td>{bmap.get(d.bookingId)?.reference}</td><td>{REASON[d.reason]}</td><td>{d.resolution}</td><td>{formatMoney(d.refundMinor, "NGN")}</td><td>{when(d.resolvedAt)}</td></tr>
        ))}</tbody>
      </table></div>
    </AdminShell>
  );
}
