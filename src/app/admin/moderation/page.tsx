import Link from "next/link";
import type { Metadata } from "next";
import { requirePage } from "@/lib/server/current";
import { C } from "@/lib/server/db";
import { when } from "@/lib/server/admin";
import AdminShell from "../AdminShell";
import AdminForm from "../AdminForm";

export const metadata: Metadata = { title: "Moderation", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const REASON: Record<string, string> = { contact_details: "Contact details / off-platform", harassment: "Harassment", inappropriate: "Inappropriate", false_information: "False information", safety: "Safety", other: "Other" };

export default async function AdminModeration() {
  const { actor } = await requirePage({ admin: "content:moderate", next: "/admin/moderation" });
  const reports = await (await C.reports()).find({ status: "open" }).sort({ createdAt: 1 }).limit(100).toArray();
  const ids = (t: string) => reports.filter((r) => r.targetType === t).map((r) => r.targetId);
  const [messages, reviews, listings] = await Promise.all([
    (await C.messages()).find({ _id: { $in: ids("message") } }, { projection: { body: 1, bookingId: 1, hiddenAt: 1 } }).toArray(),
    (await C.reviews()).find({ _id: { $in: ids("review") } }, { projection: { text: 1, rating: 1, listingId: 1, hiddenAt: 1 } }).toArray(),
    (await C.listings()).find({ _id: { $in: ids("listing") } }, { projection: { title: 1, slug: 1, status: 1 } }).toArray(),
  ]);
  const msg = new Map(messages.map((m) => [m._id, m]));
  const rev = new Map(reviews.map((r) => [r._id, r]));
  const lst = new Map(listings.map((l) => [l._id, l]));
  return (
    <AdminShell actor={actor} current="/admin/moderation">
      <h1>Moderation</h1>
      <p className="muted">Reported messages, reviews, listings and people. Hiding a review removes it from the Lead&apos;s rating. Honest negative reviews stay up: only hide reviews that break the law or our rules.</p>
      {reports.length === 0 ? <p>Nothing to review.</p> : reports.map((r) => {
        const actions = r.targetType === "message" || r.targetType === "review"
          ? [{ value: "hide", label: "Hide it" }, { value: "dismiss", label: "Dismiss report" }]
          : r.targetType === "listing" ? [{ value: "pause_listing", label: "Pause listing" }, { value: "dismiss", label: "Dismiss report" }]
          : [{ value: "dismiss", label: "Close report (use Users to suspend)" }];
        return (
          <article key={r._id} className="card stack">
            <h2 style={{ fontSize: "1.1rem", margin: 0 }}>{r.targetType} · {REASON[r.reason]} · {when(r.createdAt)}</h2>
            {r.targetType === "message" ? <blockquote style={{ margin: 0 }}>{msg.get(r.targetId)?.body ?? "(deleted)"} {msg.get(r.targetId) ? <Link href={`/admin/bookings/${msg.get(r.targetId)!.bookingId}`}>(booking)</Link> : null}</blockquote> : null}
            {r.targetType === "review" ? <blockquote style={{ margin: 0 }}>{rev.get(r.targetId)?.rating}/5: {rev.get(r.targetId)?.text || "(no text)"}</blockquote> : null}
            {r.targetType === "listing" ? <p style={{ margin: 0 }}>{lst.get(r.targetId)?.title} {lst.get(r.targetId)?.status === "published" ? <Link href={`/careers/${lst.get(r.targetId)!.slug}`}>(view)</Link> : null}</p> : null}
            {r.targetType === "user" ? <p style={{ margin: 0 }}>A person was reported. User ID <code>{r.targetId}</code></p> : null}
            {r.details ? <p className="muted" style={{ margin: 0 }}>Reporter says: {r.details}</p> : null}
            <AdminForm path={`/admin/reports/${r._id}`} submitLabel="Apply" fields={[
              { name: "action", label: "Action", type: "select", options: actions },
              { name: "resolution", label: "Note", required: true },
            ]} />
          </article>
        );
      })}
    </AdminShell>
  );
}
