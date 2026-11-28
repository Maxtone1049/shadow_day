"use client";

import { useRouter } from "next/navigation";
import ApiForm from "@/components/ApiForm";

export default function LeadDecision({ appId }: { appId: string }) {
  const router = useRouter();
  return (
    <ApiForm
      path={`/admin/leads/${appId}/decision`}
      submitLabel="Save decision"
      onDone={() => router.refresh()}
      successMessage={() => "Decision saved."}
      toBody={(f) => ({ decision: String(f.get("decision") ?? ""), reason: String(f.get("reason") ?? "") })}
    >
      {(errors) => (
        <>
          <div className="field">
            <label htmlFor={`d-${appId}`}>Decision</label>
            <select id={`d-${appId}`} name="decision" required aria-invalid={errors.decision ? true : undefined}>
              <option value="">Choose…</option>
              <option value="approve_adults">Approve for adult guests</option>
              <option value="approve_teens">Approve for adults and teens</option>
              <option value="request_info">Ask for more information</option>
              <option value="reject">Reject</option>
            </select>
          </div>
          <div className="field">
            <label htmlFor={`r-${appId}`}>Reason (required, kept in audit log)</label>
            <textarea id={`r-${appId}`} name="reason" required minLength={3} maxLength={1000} rows={2} aria-invalid={errors.reason ? true : undefined} />
            {errors.reason ? <span className="error" role="alert">{errors.reason}</span> : null}
          </div>
        </>
      )}
    </ApiForm>
  );
}
