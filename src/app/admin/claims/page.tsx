import Link from "next/link";
import type { Metadata } from "next";
import { requirePage } from "@/lib/server/current";
import { C } from "@/lib/server/db";
import { when } from "@/lib/server/admin";
import { formatMoney } from "@/lib/core/money";
import AdminShell from "../AdminShell";
import AdminForm from "../AdminForm";

export const metadata: Metadata = { title: "Insurance claims", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const STATUSES = ["open", "submitted", "approved", "rejected", "paid"].map((s) => ({ value: s, label: s[0].toUpperCase() + s.slice(1) }));

export default async function AdminClaims() {
  const { actor } = await requirePage({ admin: "claims:manage", next: "/admin/claims" });
  const claims = await (await C.claims()).find({}).sort({ updatedAt: -1 }).limit(100).toArray();
  const refs = new Map((await (await C.bookings()).find({ _id: { $in: claims.map((c) => c.bookingId) } }, { projection: { reference: 1 } }).toArray()).map((b) => [b._id, b.reference]));
  return (
    <AdminShell actor={actor} current="/admin/claims">
      <h1>Insurance claims</h1>
      <p className="muted">Day insurance covers confirmed days from check-in. Keep the insurer&apos;s reference on every claim.</p>
      {claims.length === 0 ? <p>No claims.</p> : claims.map((c) => (
        <article key={c._id} className="card stack">
          <h2 style={{ fontSize: "1.15rem", margin: 0 }}>Claim for <Link href={`/admin/bookings/${c.bookingId}`}>{refs.get(c.bookingId) ?? "booking"}</Link> <span className="pill">{c.status}</span></h2>
          <p style={{ margin: 0 }}>{c.summary}</p>
          <p className="muted" style={{ margin: 0 }}>Amount {formatMoney(c.amountMinor, "NGN")} · insurer ref {c.insurerReference || "none yet"} · updated {when(c.updatedAt)}</p>
          {c.notes.length ? <ul>{c.notes.map((n, i) => <li key={i}>{when(n.at)}: {n.body}</li>)}</ul> : null}
          <details><summary style={{ cursor: "pointer", minHeight: 32 }}>Update claim</summary>
            <AdminForm path={`/admin/claims/${c._id}`} submitLabel="Save" fields={[
              { name: "status", label: "Status", type: "select", options: STATUSES, defaultValue: c.status },
              { name: "insurerReference", label: "Insurer reference", defaultValue: c.insurerReference },
              { name: "note", label: "Note", type: "textarea" },
            ]} />
          </details>
        </article>
      ))}
      <section aria-labelledby="new-h" className="card stack">
        <h2 id="new-h" style={{ fontSize: "1.15rem" }}>Open a claim</h2>
        <AdminForm path="/admin/claims" submitLabel="Open claim" fields={[
          { name: "bookingId", label: "Booking ID", required: true, hint: "Copy it from the booking page." },
          { name: "summary", label: "What happened", type: "textarea", required: true },
          { name: "amountMinor", label: "Amount claimed (₦)", type: "money", defaultValue: 0 },
        ]} />
      </section>
    </AdminShell>
  );
}
