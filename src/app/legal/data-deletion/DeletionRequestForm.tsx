"use client";

import ApiForm from "@/components/ApiForm";
import Field from "@/components/Field";

export default function DeletionRequestForm() {
  return (
    <ApiForm
      path="/data-deletion"
      submitLabel="Send confirmation link"
      toBody={(f) => ({ email: String(f.get("email") ?? ""), reason: String(f.get("reason") ?? "") || undefined })}
    >
      {(errors) => (
        <>
          <Field label="Email address on your account" name="email" type="email" autoComplete="email" required maxLength={254} error={errors.email} />
          <div className="field">
            <label htmlFor="reason">Anything we should know? (optional)</label>
            <textarea id="reason" name="reason" maxLength={1000} rows={3} />
          </div>
        </>
      )}
    </ApiForm>
  );
}
