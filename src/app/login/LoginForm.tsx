"use client";

import { useRouter } from "next/navigation";
import ApiForm from "@/components/ApiForm";
import Field from "@/components/Field";

export default function LoginForm({ next }: { next: string }) {
  const router = useRouter();
  return (
    <ApiForm
      path="/auth/login"
      submitLabel="Sign in"
      successMessage={() => "Signed in."}
      toBody={(f) => ({ email: String(f.get("email") ?? ""), password: String(f.get("password") ?? ""), client: "web" })}
      onDone={(d) => {
        const data = d as { mfaRequired?: boolean };
        // Admins must pass two-step verification before any admin page works.
        router.replace(data.mfaRequired ? `/admin/verify?next=${encodeURIComponent(next.startsWith("/admin") ? next : "/admin")}` : next);
        router.refresh();
      }}
    >
      {(errors) => (
        <>
          <Field label="Email" name="email" type="email" autoComplete="email" required maxLength={254} error={errors.email} />
          <Field label="Password" name="password" type="password" autoComplete="current-password" required maxLength={128} error={errors.password} />
        </>
      )}
    </ApiForm>
  );
}
