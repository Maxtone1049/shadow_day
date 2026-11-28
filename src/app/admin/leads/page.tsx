import type { Metadata } from "next";
import { requirePage } from "@/lib/server/current";
import { C, col } from "@/lib/server/db";
import AdminShell from "../AdminShell";
import LeadDecision from "./LeadDecision";

export const metadata: Metadata = { title: "Lead applications", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

type App = { _id: string; userId: string; status: string; career: string; workplace: string; idDocumentUploadId: string | null; proofUploadId: string | null; createdAt: Date };

export default async function AdminLeads() {
  const { actor } = await requirePage({ admin: "lead:approve", next: "/admin/leads" });
  const apps = await (await col<App>("lead_applications")).find({ status: { $in: ["pending", "info_requested"] } }).sort({ createdAt: 1 }).limit(50).toArray();
  const users = await (await C.users()).find({ _id: { $in: apps.map((a) => a.userId) } }, { projection: { firstName: 1 } }).toArray();
  const names = new Map(users.map((u) => [u._id, u.firstName]));
  return (
    <AdminShell actor={actor} current="/admin/leads">
      <h1>Lead applications</h1>
      {apps.length === 0 ? <p>No applications waiting.</p> : (
        <ul className="stack" style={{ listStyle: "none", padding: 0 }}>
          {apps.map((a) => (
            <li key={a._id} className="card stack">
              <h2 style={{ fontSize: "1.2rem", margin: 0 }}>{names.get(a.userId) ?? "Applicant"} · {a.career}</h2>
              <p className="muted" style={{ margin: 0 }}>{a.workplace} · applied {a.createdAt.toISOString().slice(0, 10)} · {a.status === "info_requested" ? "More info requested" : "New"}</p>
              <p style={{ margin: 0 }}>
                {a.idDocumentUploadId ? <a href={`/api/v1/uploads/${a.idDocumentUploadId}`}>ID document</a> : "No ID uploaded"} ·{" "}
                {a.proofUploadId ? <a href={`/api/v1/uploads/${a.proofUploadId}`}>Proof of work</a> : "No proof uploaded"}
              </p>
              <LeadDecision appId={a._id} />
            </li>
          ))}
        </ul>
      )}
      <p className="muted">Opening documents and every decision are recorded in the audit log.</p>
    </AdminShell>
  );
}
