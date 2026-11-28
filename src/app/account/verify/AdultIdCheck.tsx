"use client";

import Link from "next/link";
import ApiForm from "@/components/ApiForm";
import Field from "@/components/Field";
import { goToIdCheck } from "@/lib/client/idcheck";

export default function AdultIdCheck({ firstName }: { firstName: string }) {
  return (
    <ApiForm
      path="/me/id-check"
      submitLabel="Continue to the selfie check"
      successMessage={() => "Taking you to the selfie check…"}
      toBody={(f) => ({
        firstName: String(f.get("firstName") ?? ""),
        lastName: String(f.get("lastName") ?? ""),
        phone: String(f.get("phone") ?? ""),
        nin: String(f.get("nin") ?? "").replace(/\s/g, ""),
        agreeToIdCheck: f.get("agreeToIdCheck") === "on",
      })}
      onDone={(d) => goToIdCheck((d as { sessionUrl?: unknown }).sessionUrl)}
    >
      {(errors) => (
        <>
          <Field label="First name (as on your NIN)" name="firstName" autoComplete="given-name" required maxLength={50} defaultValue={firstName} error={errors.firstName} />
          <Field label="Last name (as on your NIN)" name="lastName" autoComplete="family-name" required maxLength={50} error={errors.lastName} />
          <Field label="Phone number registered with your NIN" name="phone" type="tel" autoComplete="tel" required maxLength={20} error={errors.phone} hint="Used for the check only. Not saved." />
          <Field label="NIN (11 digits)" name="nin" inputMode="numeric" autoComplete="off" required maxLength={11} error={errors.nin} hint="Sent to the verification provider only. Shadowday doesn't keep it." />
          <label className="check">
            <input type="checkbox" name="agreeToIdCheck" required />
            <span>I agree to Shadowday checking my NIN and a selfie with its verification provider, as described in the <Link href="/legal/privacy" target="_blank">Privacy Policy</Link>.</span>
          </label>
          {errors.agreeToIdCheck ? <span className="error" role="alert">{errors.agreeToIdCheck}</span> : null}
        </>
      )}
    </ApiForm>
  );
}
