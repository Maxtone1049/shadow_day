"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import ApiForm from "@/components/ApiForm";
import Field from "@/components/Field";
import { apiCall } from "@/lib/client/api";

// Two steps so it can't happen by accident or from a stolen open session:
// we email a code, and the person types it to confirm.
export default function DeleteAccount() {
  const router = useRouter();
  const [sent, setSent] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  if (!sent) {
    return (
      <div className="stack">
        <button
          type="button"
          className="btn btn-danger"
          style={{ alignSelf: "flex-start" }}
          onClick={async () => {
            const r = await apiCall<{ message?: string }>("/me/delete", { method: "PUT", body: {} });
            if (r.ok) setSent(true);
            else setMsg(r.error);
          }}
        >
          Start account deletion
        </button>
        <p aria-live="polite">{msg}</p>
      </div>
    );
  }
  return (
    <ApiForm
      path="/me/delete"
      submitLabel="Permanently delete my account"
      toBody={(f) => ({ code: String(f.get("code") ?? "").replace(/\s/g, "") })}
      onDone={() => {
        router.replace("/");
        router.refresh();
      }}
    >
      {(errors) => <Field label="Code from your email" name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} required error={errors.code} />}
    </ApiForm>
  );
}
