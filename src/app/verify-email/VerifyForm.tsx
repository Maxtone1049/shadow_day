"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import ApiForm from "@/components/ApiForm";
import Field from "@/components/Field";
import { apiCall } from "@/lib/client/api";

export default function VerifyForm({ email }: { email: string }) {
  const router = useRouter();
  const [note, setNote] = useState<string | null>(null);
  return (
    <>
      <ApiForm
        path="/auth/verify-email"
        submitLabel="Verify"
        successMessage={() => "Email verified."}
        toBody={(f) => ({ email: String(f.get("email") ?? ""), code: String(f.get("code") ?? "").replace(/\s/g, ""), client: "web" })}
        onDone={() => {
          router.replace("/account");
          router.refresh();
        }}
      >
        {(errors) => (
          <>
            <Field label="Email" name="email" type="email" autoComplete="email" defaultValue={email} required maxLength={254} error={errors.email} />
            <Field label="6-digit code" name="code" inputMode="numeric" autoComplete="one-time-code" pattern="\d{6}" maxLength={6} required error={errors.code} />
          </>
        )}
      </ApiForm>
      <button
        type="button"
        className="btn btn-secondary"
        style={{ alignSelf: "flex-start" }}
        onClick={async () => {
          const value = (document.getElementById("f-email") as HTMLInputElement | null)?.value ?? "";
          const r = await apiCall<{ message: string }>("/auth/resend-code", { body: { email: value } });
          setNote(r.ok ? r.data.message : r.error);
        }}
      >
        Send a new code
      </button>
      <p aria-live="polite">{note}</p>
    </>
  );
}
