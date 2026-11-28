import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";
import { requirePage } from "@/lib/server/current";
import { C } from "@/lib/server/db";
import { can } from "@/lib/core/rbac";
import { peopleById, when } from "@/lib/server/admin";
import { STATUS_LABEL, listingTitles } from "@/lib/server/views";
import { formatMoney } from "@/lib/core/money";
import RevealMessages from "../../RevealMessages";
import AdminShell from "../../AdminShell";
import AdminForm from "../../AdminForm";

export const metadata: Metadata = { title: "Booking detail", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function AdminBooking({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!z.string().uuid().safeParse(id).success) notFound();
  const { actor } = await requirePage({ admin: "booking:read:any", next: `/admin/bookings/${id}` });
  const b = await (await C.bookings()).findOne({ _id: id }, { projection: { checkInCodeHash: 0, checkInCodeEnc: 0 } });
  if (!b) notFound();
  const [titles, people, history, dispute, cases, review] = await Promise.all([
    listingTitles([b]),
    peopleById([b.guestUserId, b.leadUserId]),
    (await C.audit()).find({ targetId: b._id }, { projection: { meta: 0 } }).sort({ at: 1 }).limit(100).toArray(),
    (await C.disputes()).findOne({ bookingId: b._id }),
    (await C.safety()).find({ bookingId: b._id }).toArray(),
    (await C.reviews()).findOne({ bookingId: b._id }, { projection: { careerFit: 0 } }),
  ]);
  const guest = b.guestUserId ? people.get(b.guestUserId) : null;
  const refundable = b.paidAt ? b.priceMinor - (b.refundedMinor ?? 0) - (b.refundDueMinor ?? 0) : 0;
  return (
    <AdminShell actor={actor} current="/admin/bookings">
      <Link href="/admin/bookings">← Bookings</Link>
      <h1>Booking {b.reference}</h1>
      <div className="table-wrap"><table><tbody>
        <tr><th scope="row">Booking ID</th><td><code>{b._id}</code></td></tr>
        <tr><th scope="row">Shadow day</th><td>{titles.get(b.listingId)?.title}</td></tr>
        <tr><th scope="row">When</th><td>{when(b.startsAt)} to {when(b.endsAt)}</td></tr>
        <tr><th scope="row">Status</th><td>{STATUS_LABEL[b.status]}{b.cancelledBy ? ` (by ${b.cancelledBy})` : ""}</td></tr>
        <tr><th scope="row">Guest</th><td>{b.orgId ? `Group of ${b.groupSize} (organisation)` : guest ? `${guest.firstName} · ${guest.ageBand}` : "Deleted account"}</td></tr>
        <tr><th scope="row">Lead</th><td>{people.get(b.leadUserId)?.firstName ?? ""}</td></tr>
        <tr><th scope="row">Money</th><td>Paid {b.paidAt ? formatMoney(b.priceMinor, b.currency) : "nothing yet"} · commission {formatMoney(b.commissionMinor, b.currency)} · Lead {formatMoney(b.leadReceivesMinor, b.currency)} · refunded {formatMoney(b.refundedMinor ?? 0, b.currency)}{b.refundDueMinor ? ` · refund due ${formatMoney(b.refundDueMinor, b.currency)}` : ""}{b.creditIssuedMinor ? ` · credit ${formatMoney(b.creditIssuedMinor, b.currency)}` : ""}</td></tr>
        <tr><th scope="row">Payment reference</th><td>{b.paymentReference ?? ""}</td></tr>
        <tr><th scope="row">Payout</th><td>{b.payoutId ? `In payout ${b.payoutId.slice(0, 8)}` : "Not paid out"}{b.disputeOpen ? " · held (dispute)" : ""}</td></tr>
        <tr><th scope="row">Review</th><td>{review ? `${review.rating}/5${review.hiddenAt ? " (hidden)" : ""}` : "None"}</td></tr>
        <tr><th scope="row">Dispute</th><td>{dispute ? <Link href="/admin/disputes">{dispute.status}</Link> : "None"}</td></tr>
        <tr><th scope="row">SOS cases</th><td>{cases.length ? <Link href="/admin/safety">{cases.length}</Link> : "None"}</td></tr>
      </tbody></table></div>

      {can(actor, "booking:cancel:any") && ["pending_payment", "pending_consent", "confirmed"].includes(b.status) ? (
        <details className="card"><summary style={{ cursor: "pointer", minHeight: 32 }}>Cancel as Shadowday (full refund)</summary>
          <AdminForm path={`/admin/bookings/${b._id}`} submitLabel="Cancel and refund in full" danger extra={{ action: "cancel" }} fields={[{ name: "reason", label: "Reason", type: "textarea", required: true }]} confirmText="I've told the guest and the Lead." />
        </details>
      ) : null}
      {can(actor, "booking:refund") && refundable > 0 ? (
        <details className="card"><summary style={{ cursor: "pointer", minHeight: 32 }}>Manual refund (up to {formatMoney(refundable, b.currency)})</summary>
          <AdminForm path={`/admin/bookings/${b._id}`} submitLabel="Send refund" extra={{ action: "refund" }} fields={[
            { name: "amountMinor", label: "Amount (₦)", type: "money", required: true },
            { name: "reason", label: "Reason", type: "textarea", required: true },
          ]} />
        </details>
      ) : null}

      <section aria-labelledby="m-h">
        <h2 id="m-h">Messages</h2>
        <p className="muted">Opening messages is recorded in the audit log. Staff can read but not post here.</p>
        <RevealMessages bookingId={b._id} />
      </section>
      <section aria-labelledby="h-h">
        <h2 id="h-h">History</h2>
        <ol>{history.map((h) => <li key={h._id}>{when(h.at)} · {h.action}{h.reason ? ` · ${h.reason}` : ""}</li>)}</ol>
      </section>
    </AdminShell>
  );
}
