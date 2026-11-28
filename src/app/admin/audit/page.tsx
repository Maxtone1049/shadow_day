import type { Metadata } from "next";
import { requirePage } from "@/lib/server/current";
import { C } from "@/lib/server/db";
import AdminShell from "../AdminShell";

export const metadata: Metadata = { title: "Audit log", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function AdminAudit() {
  const { actor } = await requirePage({ admin: "audit:read", next: "/admin/audit" });
  const items = await (await C.audit()).find({}, { projection: { meta: 0 } }).sort({ at: -1 }).limit(200).toArray();
  return (
    <AdminShell actor={actor} current="/admin/audit">
      <h1>Audit log</h1>
      <p className="muted">Append-only: the app&apos;s database user can add entries but never change or delete them.</p>
      <div className="table-wrap"><table>
        <thead><tr><th scope="col">When (UTC)</th><th scope="col">Who</th><th scope="col">Action</th><th scope="col">Target</th><th scope="col">Reason</th></tr></thead>
        <tbody>{items.map((a) => (
          <tr key={a._id}>
            <td>{a.at.toISOString().replace("T", " ").slice(0, 19)}</td>
            <td><code>{a.actorId ? a.actorId.slice(0, 8) : "system"}</code></td>
            <td>{a.action}</td>
            <td>{a.targetType}{a.targetId ? ` ${a.targetId.slice(0, 8)}` : ""}</td>
            <td>{a.reason ?? ""}</td>
          </tr>
        ))}</tbody>
      </table></div>
    </AdminShell>
  );
}
