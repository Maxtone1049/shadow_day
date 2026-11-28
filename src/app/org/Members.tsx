"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import ApiForm from "@/components/ApiForm";
import Field from "@/components/Field";
import { apiCall } from "@/lib/client/api";

type M = { id: string; firstName: string; className: string; under18: boolean; hasGuardianPhone: boolean; guardianConfirmed: boolean };

// School route: confirm a student's guardian from the school's own records.
// Unlocks in-person group days for that student. Declaration and name are audited.
function ConfirmGuardian({ m, onDone }: { m: M; onDone: () => void }) {
  return (
    <details>
      <summary style={{ cursor: "pointer", minHeight: 32 }}>Confirm guardian<span className="sr-only"> for {m.firstName}</span></summary>
      <ApiForm
        path={`/org/members/${m.id}/guardian`}
        submitLabel="Confirm"
        successMessage={() => "Confirmed."}
        onDone={onDone}
        toBody={(f) => ({ declaration: f.get("declaration") === "on", confirmedByName: String(f.get("confirmedByName") ?? "") })}
      >
        {(errors) => (
          <>
            <label className="check">
              <input type="checkbox" name="declaration" required />
              <span>I confirm that our school records show the phone number on file belongs to {m.firstName}&apos;s parent or legal guardian.</span>
            </label>
            {errors.declaration ? <span className="error" role="alert">{errors.declaration}</span> : null}
            <Field label="Your full name" name="confirmedByName" autoComplete="name" required maxLength={100} error={errors.confirmedByName} />
          </>
        )}
      </ApiForm>
    </details>
  );
}

export default function Members({ members, canEdit, isSchool }: { members: M[]; canEdit: boolean; isSchool: boolean }) {
  const router = useRouter();
  const [under18, setUnder18] = useState(isSchool);
  const [msg, setMsg] = useState<string | null>(null);
  return (
    <div className="stack">
      {members.length === 0 ? <p>No people added yet.</p> : (
        <div className="table-wrap"><table>
          <thead><tr><th scope="col">Name</th><th scope="col">{isSchool ? "Class" : "Team"}</th><th scope="col">Under 18</th><th scope="col">Guardian phone</th>{isSchool ? <th scope="col">Guardian confirmed</th> : null}{canEdit ? <th scope="col"><span className="sr-only">Actions</span></th> : null}</tr></thead>
          <tbody>{members.map((m) => (
            <tr key={m.id}>
              <td>{m.firstName}</td><td>{m.className}</td><td>{m.under18 ? "Yes" : "No"}</td><td>{m.under18 ? (m.hasGuardianPhone ? "On file" : "Missing") : "Not needed"}</td>
              {isSchool ? <td>{!m.under18 ? "Not needed" : m.guardianConfirmed ? "Yes" : canEdit && m.hasGuardianPhone ? <ConfirmGuardian m={m} onDone={() => router.refresh()} /> : "Not yet"}</td> : null}
              {canEdit ? <td><button type="button" className="btn btn-secondary" style={{ minHeight: 36 }} onClick={async () => {
                const r = await apiCall(`/org/members/${m.id}`, { method: "DELETE" });
                if (r.ok) router.refresh(); else setMsg(r.error);
              }}>Remove<span className="sr-only"> {m.firstName}</span></button></td> : null}
            </tr>
          ))}</tbody>
        </table></div>
      )}
      <p role="status">{msg}</p>
      {canEdit ? (
        <details className="card">
          <summary style={{ fontWeight: 600, cursor: "pointer", minHeight: 32 }}>Add a person</summary>
          <ApiForm
            path="/org/members"
            submitLabel="Add"
            successMessage={() => "Added."}
            onDone={() => router.refresh()}
            toBody={(f) => ({ firstName: String(f.get("firstName") ?? ""), className: String(f.get("className") ?? ""), under18, guardianPhone: under18 ? String(f.get("guardianPhone") ?? "") : "" })}
          >
            {(errors) => (
              <>
                <Field label="First name" name="firstName" required maxLength={50} error={errors.firstName} />
                <Field label={isSchool ? "Class" : "Team"} name="className" required maxLength={40} error={errors.className} />
                <label className="check"><input type="checkbox" checked={under18} onChange={(e) => setUnder18(e.target.checked)} /> <span>Under 18 (needs guardian approval for every day)</span></label>
                {under18 ? <Field label="Parent or guardian's phone" name="guardianPhone" type="tel" required maxLength={20} error={errors.guardianPhone} hint="Used only to ask for consent by text. Stored encrypted." /> : null}
              </>
            )}
          </ApiForm>
        </details>
      ) : null}
    </div>
  );
}
