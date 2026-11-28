import type { Metadata } from "next";
import { requirePage } from "@/lib/server/current";
import { C } from "@/lib/server/db";
import { audiences } from "@/lib/server/comms";
import { when } from "@/lib/server/admin";
import AdminShell from "../AdminShell";
import AdminForm from "../AdminForm";
import SendCampaign from "./SendCampaign";

export const metadata: Metadata = { title: "Messages and alerts", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function AdminComms() {
  const { actor } = await requirePage({ admin: "comms:manage", next: "/admin/comms" });
  const users = await C.users();
  const [adults, leads, campaigns] = await Promise.all([
    users.countDocuments(audiences.adults_opted_in),
    users.countDocuments(audiences.leads_opted_in),
    (await C.campaigns()).find({}).sort({ createdAt: -1 }).limit(30).toArray(),
  ]);
  return (
    <AdminShell actor={actor} current="/admin/comms">
      <h1>Messages and alerts</h1>
      <p className="muted">Marketing email goes only to verified adults who opted in ({adults} people; {leads} of them are Leads). Under 18s never receive it. Each email has a one-click unsubscribe link. For the site-wide banner, use Platform settings.</p>
      {campaigns.map((c) => (
        <article key={c._id} className="card stack">
          <h2 style={{ fontSize: "1.1rem", margin: 0 }}>{c.subject} <span className="pill">{c.status}</span></h2>
          <p className="muted" style={{ margin: 0 }}>To {c.audience === "leads_opted_in" ? "Leads who opted in" : "adults who opted in"} · sent {c.sentCount}{c.sentAt ? ` · finished ${when(c.sentAt)}` : ""}</p>
          <details><summary style={{ cursor: "pointer", minHeight: 32 }}>Preview</summary>{c.paragraphs.map((p, i) => <p key={i}>{p}</p>)}</details>
          {c.status !== "sent" ? <SendCampaign id={c._id} /> : null}
        </article>
      ))}
      <section className="card stack" aria-labelledby="n-h">
        <h2 id="n-h" style={{ fontSize: "1.15rem" }}>New email</h2>
        <AdminForm path="/admin/comms" submitLabel="Save draft" fields={[
          { name: "subject", label: "Subject", required: true },
          { name: "audience", label: "Audience", type: "select", options: [{ value: "adults_opted_in", label: "Adults who opted in" }, { value: "leads_opted_in", label: "Leads who opted in" }] },
          { name: "p1", label: "Paragraph 1", type: "textarea", required: true },
          { name: "p2", label: "Paragraph 2 (optional)", type: "textarea" },
          { name: "p3", label: "Paragraph 3 (optional)", type: "textarea" },
        ]} />
        <p className="muted" style={{ margin: 0 }}>Be accurate: no invented numbers, no fake urgency, no claims we can&apos;t back up.</p>
      </section>
    </AdminShell>
  );
}
