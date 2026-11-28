"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import ApiForm from "@/components/ApiForm";
import Field from "@/components/Field";
import { apiCall } from "@/lib/client/api";

type Enrol = { enrolled: true } | { enrolled: false; secret: string; otpauthUrl: string };

export default function MfaForm({ next }: { next: string }) {
  const router = useRouter();
  const [enrol, setEnrol] = useState<Enrol | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    apiCall<Enrol>("/auth/mfa").then((r) => (r.ok ? setEnrol(r.data) : setError(r.error)));
  }, []);
  if (error) return <p className="alert alert-error" role="alert">{error}</p>;
  if (!enrol) return <p aria-live="polite">Loading…</p>;
  return (
    <div className="stack">
      {!enrol.enrolled ? (
        <div className="card stack">
          <h2 style={{ fontSize: "1.2rem" }}>Set up your authenticator</h2>
          <p style={{ margin: 0 }}>In Google Authenticator, Microsoft Authenticator or 1Password, add an account with this setup key. It is shown only until you use it once.</p>
          <p style={{ margin: 0 }}><code style={{ wordBreak: "break-all", fontSize: "1.1rem" }}>{enrol.secret}</code></p>
          <p style={{ margin: 0 }}><a href={enrol.otpauthUrl}>Open in authenticator app (on this device)</a></p>
        </div>
      ) : null}
      <ApiForm
        path="/auth/mfa"
        submitLabel="Verify"
        toBody={(f) => ({ code: String(f.get("code") ?? "").replace(/\s/g, "") })}
        onDone={() => {
          router.replace(next);
          router.refresh();
        }}
      >
        {(errors) => <Field label="6-digit code" name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} required error={errors.code} />}
      </ApiForm>
    </div>
  );
}
