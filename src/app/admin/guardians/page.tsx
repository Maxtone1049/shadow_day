import type { Metadata } from "next";
import { requirePage } from "@/lib/server/current";
import { C, type GuardianVerificationDoc } from "@/lib/server/db";
import { peopleById, when } from "@/lib/server/admin";
import AdminShell from "../AdminShell";
import AdminForm from "../AdminForm";
import RevealPhone from "./RevealPhone";

export const metadata: Metadata = { title: "Guardian checks", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const FLAG_LABEL: Record<string, string> = {
  nin_many_children: "Same NIN guards 3+ children",
  phone_many_children: "Same phone guards 3+ children",
  guardian_phone_is_teen_phone: "Guardian phone is the teen's phone",
  same_device_as_teen: "Same device and network as the teen",
  name_mismatch: "Name doesn't match the NIN",
  name_differs_from_consent: "First name differs from the SMS approval",
  phone_mismatch: "NIN phone isn't the approving phone",
  liveness_failed: "Selfie check failed",
};

export default async function AdminGuardians() {
  const { actor } = await requirePage({ admin: "safety:manage", next: "/admin/guardians" });
  const gv = await C.guardianVerifications();
  const [flagged, firstCall, recent] = await Promise.all([
    gv.find({ status: "pending", checkedAt: { $ne: null } }).sort({ checkedAt: 1 }).limit(100).toArray(),
    gv.find({ status: "verified", videoCallStatus: { $ne: "passed" } }).sort({ checkedAt: 1 }).limit(100).toArray(),
    gv.find({ $or: [{ status: { $in: ["failed", "revoked"] } }, { videoCallStatus: "passed" }, { checkedAt: null }] }).sort({ createdAt: -1 }).limit(30).toArray(),
  ]);
  const people = await peopleById([...flagged, ...firstCall, ...recent].map((v) => v.childUserId));
  return (
    <AdminShell actor={actor} current="/admin/guardians">
      <h1>Guardian checks</h1>
      <p className="muted">Video-call the guardian on the phone that approved by SMS. Check they match the name on the NIN and know the teen. Never share the teen&apos;s details on the call. Every decision is audited.</p>
      <section aria-labelledby="flagged-h" className="stack">
        <h2 id="flagged-h">Flagged for review <span className={`pill${flagged.length ? " red" : ""}`}>{flagged.length}</span></h2>
        {flagged.length === 0 ? <p>Nothing flagged.</p> : flagged.map((v) => <Row key={v._id} v={v} child={people.get(v.childUserId)} review />)}
      </section>
      <section aria-labelledby="first-h" className="stack">
        <h2 id="first-h">Video call before the first in-person day <span className="pill">{firstCall.length}</span></h2>
        {firstCall.length === 0 ? <p>None waiting.</p> : firstCall.map((v) => <Row key={v._id} v={v} child={people.get(v.childUserId)} review={false} />)}
      </section>
      <section aria-labelledby="recent-h">
        <h2 id="recent-h">Recent</h2>
        <div className="table-wrap"><table>
          <thead><tr><th scope="col">Started</th><th scope="col">Guardian</th><th scope="col">Teen</th><th scope="col">Status</th><th scope="col">Call</th></tr></thead>
          <tbody>{recent.map((v) => (
            <tr key={v._id}><td>{when(v.createdAt)}</td><td>{v.guardianFirstName} {v.guardianLastName}</td><td>{people.get(v.childUserId)?.firstName ?? ""}</td><td>{v.checkedAt ? v.status : "selfie not finished"}</td><td>{v.videoCallStatus.replace("_", " ")}</td></tr>
          ))}</tbody>
        </table></div>
      </section>
    </AdminShell>
  );
}

function Row({ v, child, review }: { v: GuardianVerificationDoc; child?: { firstName: string }; review: boolean }) {
  return (
    <article className="card stack" style={review ? { border: "2px solid var(--danger)" } : undefined}>
      <h3 style={{ margin: 0 }}>{v.guardianFirstName} {v.guardianLastName} for {child?.firstName ?? "a teen"}</h3>
      <p style={{ margin: 0 }}>
        {v.relationship === "parent" ? "Parent" : "Legal guardian"} · checked {when(v.checkedAt)} · name {v.nameMatch ? "matches" : "doesn't match"} · phone {v.phoneMatch ? "matches" : "doesn't match"} · selfie {v.livenessPassed ? "passed" : "failed"}
      </p>
      {v.riskFlags.length ? (
        <ul style={{ margin: 0 }}>{v.riskFlags.map((f) => <li key={f}>{FLAG_LABEL[f] ?? f}</li>)}</ul>
      ) : <p className="muted" style={{ margin: 0 }}>No risk flags. Video call needed before the first in-person day.</p>}
      <p style={{ margin: 0 }}>Guardian phone: <RevealPhone verificationId={v._id} /></p>
      <AdminForm path={`/admin/guardians/${v._id}`} submitLabel="Record call" fields={[
        { name: "decision", label: "Video call result", type: "select", required: true, options: [
          { value: "passed", label: "Call passed: the guardian is who they say" },
          { value: "failed", label: "Call failed: keep in-person days locked" },
        ] },
        { name: "reason", label: "What happened on the call (who, what you checked)", type: "textarea", required: true },
      ]} />
    </article>
  );
}
