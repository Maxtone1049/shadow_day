"use client";

import { useRouter } from "next/navigation";
import ApiForm from "@/components/ApiForm";
import Field from "@/components/Field";

export default function TeamForm({ roles }: { roles: { value: string; help: string }[] }) {
  const router = useRouter();
  return (
    <ApiForm
      path="/admin/team"
      method="PUT"
      submitLabel="Save roles"
      onDone={() => router.refresh()}
      toBody={(f) => ({ email: String(f.get("email") ?? ""), roles: f.getAll("roles").map(String), reason: String(f.get("reason") ?? "") })}
    >
      {(errors) => (
        <>
          <Field label="Their account email" name="email" type="email" required maxLength={254} error={errors.email} hint="They need a verified Shadowday account first." />
          <fieldset style={{ border: "none", padding: 0 }}>
            <legend style={{ fontWeight: 600 }}>Roles (untick all to remove admin access)</legend>
            {roles.map((r) => <label key={r.value} className="check"><input type="checkbox" name="roles" value={r.value} /> <span><code>{r.value}</code>: {r.help}</span></label>)}
          </fieldset>
          <Field label="Reason" name="reason" required maxLength={500} error={errors.reason} />
        </>
      )}
    </ApiForm>
  );
}
