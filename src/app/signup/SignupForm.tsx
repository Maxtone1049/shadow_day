"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import ApiForm from "@/components/ApiForm";
import Field from "@/components/Field";

// Consent rules on this form:
// - Terms/Privacy checkbox is required and never pre-ticked.
// - Marketing is a separate, optional, unticked box, hidden for under 18s.
// - Under 18s must give a guardian's phone; the guardian approves by SMS.
export default function SignupForm() {
  const router = useRouter();
  const [age, setAge] = useState<"18+" | "15-17" | "">("");
  return (
    <ApiForm
      path="/auth/signup"
      submitLabel="Create account"
      toBody={(f) => ({
        firstName: String(f.get("firstName") ?? ""),
        email: String(f.get("email") ?? ""),
        password: String(f.get("password") ?? ""),
        ageBand: age,
        guardianPhone: age === "15-17" ? String(f.get("guardianPhone") ?? "") : undefined,
        acceptTerms: f.get("acceptTerms") === "on",
        marketingOptIn: age === "18+" && f.get("marketingOptIn") === "on",
        client: "web",
      })}
      onDone={() => {
        const email = (document.getElementById("f-email") as HTMLInputElement | null)?.value ?? "";
        router.push(`/verify-email?email=${encodeURIComponent(email)}`);
      }}
    >
      {(errors) => (
        <>
          <Field label="First name" name="firstName" autoComplete="given-name" required maxLength={50} error={errors.firstName} />
          <Field label="Email" name="email" type="email" autoComplete="email" required maxLength={254} error={errors.email} />
          <Field label="Password" name="password" type="password" autoComplete="new-password" required minLength={10} maxLength={128} hint="At least 10 characters. A short phrase works well." error={errors.password} />
          <fieldset className="field" style={{ border: "none", padding: 0, margin: 0 }}>
            <legend style={{ fontWeight: 600, marginBottom: 6 }}>How old are you?</legend>
            <label className="check"><input type="radio" name="ageBand" value="18+" checked={age === "18+"} onChange={() => setAge("18+")} required /> 18 or over</label>
            <label className="check"><input type="radio" name="ageBand" value="15-17" checked={age === "15-17"} onChange={() => setAge("15-17")} /> 15 to 17</label>
            {errors.ageBand ? <span className="error" role="alert">Choose your age group.</span> : null}
          </fieldset>
          {age === "15-17" ? (
            <Field
              label="Parent or guardian's phone number"
              name="guardianPhone"
              type="tel"
              autoComplete="off"
              required
              maxLength={20}
              hint="We'll text them to approve your account. You can browse while you wait."
              error={errors.guardianPhone}
            />
          ) : null}
          <label className="check">
            <input type="checkbox" name="acceptTerms" required aria-describedby={errors.acceptTerms ? "terms-error" : undefined} />
            <span>I agree to the <Link href="/legal/terms" target="_blank">Terms of Service</Link> and have read the <Link href="/legal/privacy" target="_blank">Privacy Policy</Link>.</span>
          </label>
          {errors.acceptTerms ? <span id="terms-error" className="error" role="alert">{errors.acceptTerms}</span> : null}
          {age === "18+" ? (
            <label className="check">
              <input type="checkbox" name="marketingOptIn" />
              <span>Optional: email me about new careers and drops. Unsubscribe any time.</span>
            </label>
          ) : null}
        </>
      )}
    </ApiForm>
  );
}
