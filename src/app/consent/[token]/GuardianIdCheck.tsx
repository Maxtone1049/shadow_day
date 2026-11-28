"use client";

import Link from "next/link";
import { useState } from "react";
import { apiCall } from "@/lib/client/api";
import { goToIdCheck } from "@/lib/client/idcheck";
import ApiForm from "@/components/ApiForm";
import Field from "@/components/Field";

export type IdCheckInfo = { available: boolean; status: string | null; videoCallStatus: string | null };

const STATUS: Record<string, string> = {
  in_progress: "Your ID check is in progress. Refresh this page in a minute to see the result.",
  verified: "Your ID check passed. In-person days with teen-approved Leads are unlocked. Before the first one, Shadowday will have a short video call with you.",
  pending: "Thanks. A member of the Shadowday safety team will contact you to arrange a short video call before in-person days are unlocked.",
  failed: "The ID check didn't pass, so in-person days stay locked. Virtual days are still available. You can try again below.",
};

// Optional second step after approving by text: the guardian's own ID check
// (NIN + selfie with a licensed provider). Unlocks in-person days.
export default function GuardianIdCheck({ base, childFirstName, idCheck }: { base: string; childFirstName: string; idCheck: IdCheckInfo }) {
  const [codeSent, setCodeSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const status = idCheck.status;
  const canStart = idCheck.available && status !== "verified" && status !== "pending";
  return (
    <section className="card stack" aria-labelledby="idcheck-h">
      <h2 id="idcheck-h" style={{ fontSize: "1.2rem" }}>Unlock in-person days (optional)</h2>
      <p style={{ margin: 0 }}>
        {childFirstName} can book virtual days now. In-person days need a quick ID check of <strong>you</strong>, the parent or guardian: your NIN and a short selfie check with our licensed verification provider. Shadowday keeps only the result (for example &quot;name matches&quot;), not your NIN or selfie.
      </p>
      {status ? <p className="alert" role="status">{STATUS[status] ?? ""}</p> : null}
      {!idCheck.available ? <p className="muted" style={{ margin: 0 }}>Online ID checks aren&apos;t open yet.</p> : null}
      {error ? <p className="alert alert-error" role="alert">{error}</p> : null}
      {canStart && !codeSent ? (
        <button
          type="button"
          className="btn btn-secondary"
          style={{ alignSelf: "flex-start" }}
          onClick={async () => {
            const r = await apiCall(`${base}/otp`, { body: {} });
            if (r.ok) setCodeSent(true);
            else setError(r.error);
          }}
        >
          Text me a code to start the ID check
        </button>
      ) : null}
      {canStart && codeSent ? (
        <ApiForm
          path={`${base}/id-check`}
          submitLabel="Continue to the selfie check"
          successMessage={() => "Taking you to the selfie check…"}
          toBody={(f) => ({
            code: String(f.get("code") ?? "").replace(/\s/g, ""),
            firstName: String(f.get("firstName") ?? ""),
            lastName: String(f.get("lastName") ?? ""),
            relationship: String(f.get("relationship") ?? ""),
            nin: String(f.get("nin") ?? "").replace(/\s/g, ""),
            agreeToIdCheck: f.get("agreeToIdCheck") === "on",
          })}
          onDone={(d) => goToIdCheck((d as { sessionUrl?: unknown }).sessionUrl)}
        >
          {(errors) => (
            <>
              <Field label="Your first name (as on your NIN)" name="firstName" autoComplete="given-name" required maxLength={50} error={errors.firstName} />
              <Field label="Your last name (as on your NIN)" name="lastName" autoComplete="family-name" required maxLength={50} error={errors.lastName} />
              <fieldset style={{ border: "none", padding: 0 }}>
                <legend style={{ fontWeight: 600 }}>You are {childFirstName}&apos;s</legend>
                <label className="check"><input type="radio" name="relationship" value="parent" required /> Parent</label>
                <label className="check"><input type="radio" name="relationship" value="legal_guardian" /> Legal guardian</label>
                {errors.relationship ? <span className="error" role="alert">Choose one.</span> : null}
              </fieldset>
              <Field label="Your NIN (11 digits)" name="nin" inputMode="numeric" autoComplete="off" required maxLength={11} error={errors.nin} hint="Sent to the verification provider only. It must be registered to this phone number." />
              <label className="check">
                <input type="checkbox" name="agreeToIdCheck" required />
                <span>I agree to Shadowday checking my NIN and a selfie with its verification provider, as described in the <Link href="/legal/privacy" target="_blank">Privacy Policy</Link>.</span>
              </label>
              {errors.agreeToIdCheck ? <span className="error" role="alert">{errors.agreeToIdCheck}</span> : null}
              <Field label="Code from the text message" name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} required error={errors.code} />
            </>
          )}
        </ApiForm>
      ) : null}
    </section>
  );
}
