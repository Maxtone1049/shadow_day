import Link from "next/link";
import type { Metadata } from "next";
import { requirePage } from "@/lib/server/current";
import { C, type BookingDoc } from "@/lib/server/db";
import { when } from "@/lib/server/admin";
import { STATUS_LABEL, listingTitles } from "@/lib/server/views";
import { formatMoney } from "@/lib/core/money";
import AdminShell from "../AdminShell";

export const metadata: Metadata = { title: "Bookings", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const STATUSES = Object.keys(STATUS_LABEL) as BookingDoc["status"][];

export default async function AdminBookings({ searchParams }: { searchParams: Promise<{ status?: string; ref?: string; date?: string }> }) {
  const { actor } = await requirePage({ admin: "booking:read:any", next: "/admin/bookings" });
  const sp = await searchParams;
  const filter: Record<string, unknown> = {};
  if (sp.status && (STATUSES as string[]).includes(sp.status)) filter.status = sp.status;
  if (sp.ref && /^(BK|GB)-[A-Z0-9]{4,8}$/i.test(sp.ref.trim())) filter.reference = sp.ref.trim().toUpperCase();
  if (sp.date && /^\d{4}-\d{2}-\d{2}$/.test(sp.date)) {
    const start = new Date(`${sp.date}T00:00:00+01:00`);
    filter.startsAt = { $gte: start, $lt: new Date(start.getTime() + 86_400_000) };
  }
  const rows = await (await C.bookings()).find(filter, { projection: { checkInCodeHash: 0, checkInCodeEnc: 0 } }).sort({ startsAt: -1 }).limit(100).toArray();
  const titles = await listingTitles(rows);
  return (
    <AdminShell actor={actor} current="/admin/bookings">
      <h1>Bookings</h1>
      <form method="get" className="row" role="search" aria-label="Filter bookings">
        <div className="field"><label htmlFor="ref">Reference</label><input id="ref" name="ref" defaultValue={sp.ref ?? ""} placeholder="BK-ABC123" maxLength={12} /></div>
        <div className="field"><label htmlFor="date">Day</label><input id="date" name="date" type="date" defaultValue={sp.date ?? ""} /></div>
        <div className="field"><label htmlFor="status">Status</label>
          <select id="status" name="status" defaultValue={sp.status ?? ""}><option value="">Any</option>{STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}</select>
        </div>
        <button className="btn btn-primary" type="submit" style={{ alignSelf: "flex-end" }}>Filter</button>
      </form>
      <div className="table-wrap"><table>
        <thead><tr><th scope="col">Reference</th><th scope="col">Day</th><th scope="col">Shadow day</th><th scope="col">Status</th><th scope="col">Price</th><th scope="col">Flags</th></tr></thead>
        <tbody>{rows.map((b) => (
          <tr key={b._id}>
            <td><Link href={`/admin/bookings/${b._id}`}>{b.reference}</Link></td>
            <td>{when(b.startsAt)}</td>
            <td>{titles.get(b.listingId)?.title ?? ""}{b.groupSize > 1 ? ` (group of ${b.groupSize})` : ""}</td>
            <td>{STATUS_LABEL[b.status]}</td>
            <td>{formatMoney(b.priceMinor, b.currency)}</td>
            <td>{b.disputeOpen ? <span className="pill red">Dispute</span> : null} {b.refundDueMinor ? <span className="pill red">Refund due</span> : null}</td>
          </tr>
        ))}</tbody>
      </table></div>
    </AdminShell>
  );
}
