import Link from "next/link";
import type { Metadata } from "next";
import { requirePage } from "@/lib/server/current";
import { C } from "@/lib/server/db";
import { can } from "@/lib/core/rbac";
import { peopleById, when } from "@/lib/server/admin";
import { formatMoney } from "@/lib/core/money";
import AdminShell from "../AdminShell";
import AdminForm from "../AdminForm";

export const metadata: Metadata = { title: "Payouts and refunds", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function AdminPayouts() {
  const { actor } = await requirePage({ admin: "payout:read", next: "/admin/payouts" });
  const payouts = await (await C.payouts()).find({}).sort({ createdAt: -1 }).limit(100).toArray();
  const accounts = new Map((await (await C.payoutAccounts()).find({ _id: { $in: payouts.map((p) => p.leadUserId) } }).toArray()).map((a) => [a._id, a]));
  const people = await peopleById([...payouts.map((p) => p.leadUserId), ...payouts.map((p) => p.createdBy), ...payouts.map((p) => p.approvedBy)]);
  const refundsDue = await (await C.bookings()).find({ refundDueMinor: { $gt: 0 } }, { projection: { reference: 1, refundDueMinor: 1, currency: 1, updatedAt: 1 } }).limit(100).toArray();
  const pending = payouts.filter((p) => p.status === "pending_approval");
  return (
    <AdminShell actor={actor} current="/admin/payouts">
      <h1>Payouts and refunds</h1>
      <p className="muted">Leads are paid for days that ended over 7 days ago with no open dispute. One admin prepares a payout; a different admin approves it.</p>
      {can(actor, "finance:manage") ? <AdminForm path="/admin/payouts" submitLabel="Prepare this week's payouts" /> : null}
      <section aria-labelledby="pa-h" className="stack">
        <h2 id="pa-h">Waiting for approval <span className="pill">{pending.length}</span></h2>
        {pending.map((p) => {
          const a = accounts.get(p.leadUserId);
          const mine = p.createdBy === actor.id;
          return (
            <article key={p._id} className="card stack">
              <h3 style={{ margin: 0 }}>{people.get(p.leadUserId)?.firstName ?? "Lead"} · {formatMoney(p.amountMinor, p.currency)} for {p.bookingIds.length} days</h3>
              <p className="muted" style={{ margin: 0 }}>To {a ? `${a.bankName} ••••${a.accountLast4} (${a.accountName}), account updated ${when(a.updatedAt)}` : "no account"} · prepared by {people.get(p.createdBy)?.firstName} {when(p.createdAt)}</p>
              {a && Date.now() - a.updatedAt.getTime() < 48 * 3_600_000 ? <p className="alert alert-error" style={{ margin: 0 }}>Bank account changed in the last 48 hours. Approval is blocked until 48 hours have passed; confirm the change with the Lead by phone.</p> : null}
              {can(actor, "payout:approve") && !mine ? (
                <div className="row" style={{ alignItems: "flex-start" }}>
                  <AdminForm path={`/admin/payouts/${p._id}`} submitLabel="Approve and send" extra={{ action: "approve" }} fields={[{ name: "reason", label: "Approval note", required: true, defaultValue: "Checked days and account" }]} />
                  <AdminForm path={`/admin/payouts/${p._id}`} submitLabel="Reject" danger extra={{ action: "reject" }} fields={[{ name: "reason", label: "Why", required: true }]} />
                </div>
              ) : mine ? <p className="muted" style={{ margin: 0 }}>You prepared this payout, so another admin must approve it.</p> : null}
            </article>
          );
        })}
      </section>
      <section aria-labelledby="rd-h">
        <h2 id="rd-h">Refunds Paystack hasn&apos;t accepted yet</h2>
        {refundsDue.length === 0 ? <p>None.</p> : refundsDue.map((b) => (
          <div key={b._id} className="card row" style={{ justifyContent: "space-between" }}>
            <span><Link href={`/admin/bookings/${b._id}`}>{b.reference}</Link> · {formatMoney(b.refundDueMinor ?? 0, b.currency)} · since {when(b.updatedAt)}</span>
            {can(actor, "booking:refund") ? <AdminForm path={`/admin/refunds/${b._id}`} submitLabel="Retry refund" /> : null}
          </div>
        ))}
      </section>
      <section aria-labelledby="hist-h">
        <h2 id="hist-h">History</h2>
        <div className="table-wrap"><table>
          <thead><tr><th scope="col">Created</th><th scope="col">Lead</th><th scope="col">Amount</th><th scope="col">Status</th><th scope="col">Approved by</th><th scope="col">Note</th></tr></thead>
          <tbody>{payouts.filter((p) => p.status !== "pending_approval").map((p) => (
            <tr key={p._id}><td>{when(p.createdAt)}</td><td>{people.get(p.leadUserId)?.firstName}</td><td>{formatMoney(p.amountMinor, p.currency)}</td><td>{p.status}</td><td>{p.approvedBy ? people.get(p.approvedBy)?.firstName : ""}</td><td>{p.failureReason ?? ""}</td></tr>
          ))}</tbody>
        </table></div>
      </section>
    </AdminShell>
  );
}
