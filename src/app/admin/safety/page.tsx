import Link from "next/link";
import type { Metadata } from "next";
import { requirePage } from "@/lib/server/current";
import { C } from "@/lib/server/db";
import { peopleById, when } from "@/lib/server/admin";
import AdminShell from "../AdminShell";
import AdminForm from "../AdminForm";

export const metadata: Metadata = { title: "Safety and SOS", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function AdminSafety() {
  const { actor } = await requirePage({ admin: "safety:manage", next: "/admin/safety" });
  const cases = await (await C.safety()).find({}).sort({ status: -1, openedAt: -1 }).limit(100).toArray();
  const bookings = await (await C.bookings()).find({ _id: { $in: cases.map((c) => c.bookingId) } }, { projection: { reference: 1, guestUserId: 1, leadUserId: 1, groupSize: 1 } }).toArray();
  const bmap = new Map(bookings.map((b) => [b._id, b]));
  const people = await peopleById([...bookings.map((b) => b.guestUserId), ...bookings.map((b) => b.leadUserId), ...cases.map((c) => c.raisedByUserId)]);
  const open = cases.filter((c) => c.status === "open");
  const closed = cases.filter((c) => c.status === "closed").slice(0, 30);
  return (
    <AdminShell actor={actor} current="/admin/safety">
      <h1>Safety and SOS</h1>
      <p className="muted">Call the person first. Locations are shown only for the case they were shared with. Every action is audited.</p>
      <section aria-labelledby="open-h" className="stack">
        <h2 id="open-h">Open cases <span className={`pill${open.length ? " red" : ""}`}>{open.length}</span></h2>
        {open.length === 0 ? <p>No open cases.</p> : open.map((c) => {
          const b = bmap.get(c.bookingId);
          const raiser = people.get(c.raisedByUserId);
          return (
            <article key={c._id} className="card stack" style={{ border: "2px solid var(--danger)" }}>
              <h3 style={{ margin: 0 }}>SOS from {raiser?.firstName ?? "a user"}{raiser?.ageBand === "15-17" ? " (under 18, guardian alerted)" : ""}</h3>
              <p style={{ margin: 0 }}>Opened {when(c.openedAt)} · booking {b ? <Link href={`/admin/bookings/${b._id}`}>{b.reference}</Link> : "unknown"} · Lead {b ? people.get(b.leadUserId)?.firstName ?? "" : ""}</p>
              {c.latitude !== null && c.longitude !== null ? (
                <p style={{ margin: 0 }}>Location: <a href={`https://www.openstreetmap.org/?mlat=${c.latitude}&mlon=${c.longitude}#map=17/${c.latitude}/${c.longitude}`} target="_blank" rel="noopener noreferrer">{c.latitude.toFixed(5)}, {c.longitude.toFixed(5)}</a></p>
              ) : <p style={{ margin: 0 }}>No location shared.</p>}
              <AdminForm path={`/admin/safety/${c._id}`} submitLabel="Close case" fields={[
                { name: "outcome", label: "Outcome (what happened, who was contacted)", type: "textarea", required: true },
                { name: "createClaim", label: "Open an insurance claim for this case", type: "checkbox" },
              ]} />
            </article>
          );
        })}
      </section>
      <section aria-labelledby="closed-h">
        <h2 id="closed-h">Recently closed</h2>
        <div className="table-wrap"><table>
          <thead><tr><th scope="col">Opened</th><th scope="col">Closed</th><th scope="col">Booking</th><th scope="col">Outcome</th></tr></thead>
          <tbody>{closed.map((c) => <tr key={c._id}><td>{when(c.openedAt)}</td><td>{when(c.closedAt)}</td><td>{bmap.get(c.bookingId)?.reference ?? ""}</td><td>{c.outcome}</td></tr>)}</tbody>
        </table></div>
      </section>
    </AdminShell>
  );
}
