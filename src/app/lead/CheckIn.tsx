"use client";

import { useRouter } from "next/navigation";
import ApiForm from "@/components/ApiForm";
import Field from "@/components/Field";

export default function CheckIn({ bookingId, reference }: { bookingId: string; reference: string }) {
  const router = useRouter();
  return (
    <ApiForm
      path="/lead/checkin"
      submitLabel="Check in"
      className="row"
      successMessage={() => "Checked in. Have a great day."}
      onDone={() => router.refresh()}
      toBody={(f) => ({ bookingId, code: String(f.get("code") ?? "").replace(/\s/g, "") })}
    >
      {(errors) => (
        <Field id={`code-${bookingId}`} label={`Guest's 4-digit code (${reference})`} name="code" inputMode="numeric" autoComplete="off" pattern="\d{4}" maxLength={4} required error={errors.code} />
      )}
    </ApiForm>
  );
}
