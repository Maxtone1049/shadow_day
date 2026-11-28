import type { Metadata } from "next";
import { requirePage } from "@/lib/server/current";
import { earningsFor } from "@/lib/server/payouts";
import { listBanks } from "@/lib/server/paystack";
import { formatMoney } from "@/lib/core/money";
import LeadNav from "../LeadNav";
import PayoutAccountForm from "./PayoutAccountForm";

export const metadata: Metadata = { title: "Earnings and payouts", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const STATUS: Record<string, string> = { pending_approval: "Being prepared", processing: "On its way", paid: "Paid", failed: "Failed, will retry", rejected: "Held, contact support" };

export default async function Earnings() {
  const { actor } = await requirePage({ lead: true, next: "/lead/earnings" });
  const [e, banks] = await Promise.all([earningsFor(actor.id), listBanks().catch(() => [])]);
  const tiles = [
    { label: "Upcoming days", value: e.upcomingMinor, hint: "Booked, not yet hosted" },
    { label: "In the 7-day window", value: e.waitingMinor, hint: "Hosted; paid after 7 days with no problems reported" },
    { label: "Ready for the next payout", value: e.readyMinor, hint: "Paid every Friday" },
  ];
  return (
    <div className="container section stack" style={{ gap: 24 }}>
      <LeadNav current="/lead/earnings" />
      <h1>Earnings and payouts</h1>
      <p className="muted">You receive 80% of each booking. Amounts below are your share.</p>
      <div className="grid">
        {tiles.map((t) => (
          <div key={t.label} className="card stack" style={{ gap: 4 }}>
            <span className="muted">{t.label}</span>
            <strong style={{ fontSize: "1.6rem" }}>{formatMoney(t.value, "NGN")}</strong>
            <span className="muted" style={{ fontSize: "0.9rem" }}>{t.hint}</span>
          </div>
        ))}
      </div>
      <section aria-labelledby="acct-h" className="stack">
        <h2 id="acct-h">Payout account</h2>
        {e.account ? <p>Payouts go to <strong>{e.account.bankName}</strong> account ending <strong>{e.account.accountLast4}</strong> ({e.account.accountName}).</p> : <p className="alert" style={{ background: "#fff7ed", color: "#7c2d12" }}>Add your bank account so we can pay you.</p>}
        <PayoutAccountForm banks={banks} hasAccount={!!e.account} />
      </section>
      <section aria-labelledby="po-h">
        <h2 id="po-h">Payouts</h2>
        {e.payouts.length === 0 ? <p>No payouts yet.</p> : (
          <div className="table-wrap"><table>
            <thead><tr><th scope="col">Date</th><th scope="col">Days</th><th scope="col">Amount</th><th scope="col">Status</th></tr></thead>
            <tbody>{e.payouts.map((p) => (
              <tr key={p._id}><td>{p.createdAt.toISOString().slice(0, 10)}</td><td>{p.days}</td><td>{formatMoney(p.amountMinor, "NGN")}</td><td>{STATUS[p.status] ?? p.status}</td></tr>
            ))}</tbody>
          </table></div>
        )}
      </section>
    </div>
  );
}
