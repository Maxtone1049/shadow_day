import type { Metadata } from "next";
import { requirePage } from "@/lib/server/current";
import { C } from "@/lib/server/db";
import { when } from "@/lib/server/admin";
import AdminShell from "../AdminShell";
import AdminForm from "../AdminForm";

export const metadata: Metadata = { title: "Support inbox", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const STATUS = [{ value: "waiting", label: "Waiting for them" }, { value: "open", label: "Open" }, { value: "closed", label: "Closed" }];

export default async function AdminSupport({ searchParams }: { searchParams: Promise<{ show?: string }> }) {
  const { actor } = await requirePage({ admin: "support:manage", next: "/admin/support" });
  const { show } = await searchParams;
  const filter = show === "closed" ? { status: "closed" as const } : { status: { $in: ["open", "waiting"] as ("open" | "waiting")[] } };
  const tickets = await (await C.support()).find(filter).sort({ status: 1, updatedAt: 1 }).limit(100).toArray();
  return (
    <AdminShell actor={actor} current="/admin/support">
      <h1>Support inbox</h1>
      <p className="row"><a href="/admin/support">Open</a> · <a href="/admin/support?show=closed">Closed</a></p>
      {tickets.length === 0 ? <p>Nothing here.</p> : tickets.map((t) => (
        <details key={t._id} className="card" style={{ marginBottom: 10 }}>
          <summary style={{ cursor: "pointer", minHeight: 32 }}><strong>{t.reference}</strong> · {t.firstName} · {t.topic}{t.bookingRef ? ` · ${t.bookingRef}` : ""} · <span className={`pill${t.status === "open" ? " red" : ""}`}>{t.status}</span> · {when(t.updatedAt)}</summary>
          <p className="muted">{t.email}{t.userId ? " · signed-in user" : " · not signed in (verify identity before sharing account details)"}</p>
          <ol style={{ listStyle: "none", padding: 0 }}>
            {t.messages.map((m, i) => <li key={i} className="card" style={{ margin: "8px 0", background: m.from === "staff" ? "#EEF2FA" : "var(--white)" }}><strong>{m.from === "staff" ? "Shadowday" : t.firstName}</strong> · {when(m.at)}<p style={{ whiteSpace: "pre-wrap", margin: "6px 0 0" }}>{m.body}</p></li>)}
          </ol>
          <AdminForm path={`/admin/support/${t._id}`} submitLabel="Send / update" fields={[
            { name: "message", label: "Reply (emailed to them; leave empty to only change status)", type: "textarea" },
            { name: "status", label: "Status", type: "select", options: STATUS, defaultValue: "waiting" },
          ]} />
        </details>
      ))}
    </AdminShell>
  );
}
