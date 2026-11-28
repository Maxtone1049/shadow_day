import type { Metadata } from "next";
import { requirePage } from "@/lib/server/current";
import { C } from "@/lib/server/db";
import { can } from "@/lib/core/rbac";
import { when } from "@/lib/server/admin";
import { formatMoney } from "@/lib/core/money";
import AdminShell from "../AdminShell";
import AdminForm from "../AdminForm";

export const metadata: Metadata = { title: "Finance and invoices", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

function monthsBack(n: number) {
  const out: { key: string; start: Date; end: Date }[] = [];
  const now = new Date(Date.now() + 3_600_000);
  for (let i = n - 1; i >= 0; i--) {
    const y = now.getUTCFullYear();
    const m = now.getUTCMonth() - i;
    const start = new Date(Date.UTC(y, m, 1) - 3_600_000);
    const end = new Date(Date.UTC(y, m + 1, 1) - 3_600_000);
    out.push({ key: new Date(Date.UTC(y, m, 1)).toISOString().slice(0, 7), start, end });
  }
  return out;
}

export default async function AdminFinance() {
  const { actor } = await requirePage({ admin: "finance:read", next: "/admin/finance" });
  const months = monthsBack(6);
  const bookings = await C.bookings();
  const payouts = await C.payouts();
  const rows = await Promise.all(months.map(async (m) => {
    const [b] = await bookings.aggregate([
      { $match: { paidAt: { $gte: m.start, $lt: m.end }, currency: "NGN" } },
      { $group: { _id: null, gross: { $sum: "$priceMinor" }, commission: { $sum: "$commissionMinor" }, refunded: { $sum: { $ifNull: ["$refundedMinor", 0] } }, n: { $sum: 1 } } },
    ]).toArray();
    const [p] = await payouts.aggregate([{ $match: { status: "paid", updatedAt: { $gte: m.start, $lt: m.end } } }, { $group: { _id: null, paid: { $sum: "$amountMinor" } } }]).toArray();
    return { key: m.key, n: b?.n ?? 0, gross: b?.gross ?? 0, commission: b?.commission ?? 0, refunded: b?.refunded ?? 0, paid: p?.paid ?? 0 };
  }));
  const invoices = await (await C.invoices()).find({}).sort({ issuedAt: -1 }).limit(100).toArray();
  const orgs = await (await C.orgs()).find({}, { projection: { name: 1 } }).sort({ name: 1 }).limit(500).toArray();
  const orgName = new Map(orgs.map((o) => [o._id, o.name]));
  const manage = can(actor, "finance:manage");
  return (
    <AdminShell actor={actor} current="/admin/finance">
      <h1>Finance and invoices</h1>
      <section aria-labelledby="m-h">
        <h2 id="m-h">Last 6 months (₦)</h2>
        <div className="table-wrap"><table>
          <thead><tr><th scope="col">Month</th><th scope="col">Paid bookings</th><th scope="col">Gross</th><th scope="col">Commission</th><th scope="col">Refunded</th><th scope="col">Lead payouts sent</th><th scope="col">Export</th></tr></thead>
          <tbody>{rows.map((r) => (
            <tr key={r.key}><td>{r.key}</td><td>{r.n}</td><td>{formatMoney(r.gross, "NGN")}</td><td>{formatMoney(r.commission, "NGN")}</td><td>{formatMoney(r.refunded, "NGN")}</td><td>{formatMoney(r.paid, "NGN")}</td>
              <td><a href={`/api/v1/admin/finance/export?month=${r.key}`} download>CSV<span className="sr-only"> for {r.key}</span></a></td></tr>
          ))}</tbody>
        </table></div>
        <p className="muted">Gross is what guests paid (no booking fees exist). Commission is Shadowday&apos;s 20%.</p>
      </section>
      <section aria-labelledby="inv-h" className="stack">
        <h2 id="inv-h">Invoices for schools and employers</h2>
        <div className="table-wrap"><table>
          <thead><tr><th scope="col">Number</th><th scope="col">Organisation</th><th scope="col">For</th><th scope="col">Days</th><th scope="col">Amount</th><th scope="col">Status</th><th scope="col"><span className="sr-only">Actions</span></th></tr></thead>
          <tbody>{invoices.map((i) => (
            <tr key={i._id}>
              <td>{i.number}</td><td>{orgName.get(i.orgId) ?? ""}</td><td>{i.description}</td><td>{i.days}</td><td>{formatMoney(i.amountMinor, i.currency)}</td><td>{i.status}{i.paidAt ? ` ${when(i.paidAt)}` : ""}</td>
              <td>{manage && i.status === "issued" ? (
                <details><summary style={{ cursor: "pointer", minHeight: 32 }}>Update</summary>
                  <AdminForm path={`/admin/invoices/${i._id}`} submitLabel="Save" fields={[
                    { name: "action", label: "Mark as", type: "select", options: [{ value: "paid", label: "Paid (adds the days to their package)" }, { value: "void", label: "Void" }] },
                    { name: "reason", label: "Note (e.g. bank transfer reference)", required: true },
                  ]} />
                </details>
              ) : null}</td>
            </tr>
          ))}</tbody>
        </table></div>
        {manage ? (
          <div className="card stack">
            <h3 style={{ margin: 0 }}>Issue an invoice</h3>
            <AdminForm path="/admin/invoices" submitLabel="Issue invoice" fields={[
              { name: "orgId", label: "Organisation", type: "select", options: [{ value: "", label: "Choose" }, ...orgs.map((o) => ({ value: o._id, label: o.name }))], required: true },
              { name: "description", label: "Description", required: true, defaultValue: "Group shadow day package" },
              { name: "days", label: "Group days", type: "number", required: true, defaultValue: 4 },
              { name: "amountMinor", label: "Amount (₦)", type: "money", required: true },
            ]} />
          </div>
        ) : null}
      </section>
    </AdminShell>
  );
}
