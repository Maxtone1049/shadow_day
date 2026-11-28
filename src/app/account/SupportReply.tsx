"use client";

import { useRouter } from "next/navigation";
import ApiForm from "@/components/ApiForm";

export default function SupportReply({ ticketId }: { ticketId: string }) {
  const router = useRouter();
  return (
    <ApiForm path={`/support/${ticketId}/reply`} submitLabel="Send reply" successMessage={() => "Reply sent."} onDone={() => router.refresh()} toBody={(f) => ({ message: String(f.get("message") ?? "") })}>
      {(errors) => (
        <div className="field">
          <label htmlFor={`sr-${ticketId}`}>Reply</label>
          <textarea id={`sr-${ticketId}`} name="message" rows={3} maxLength={3000} required aria-invalid={errors.message ? true : undefined} />
        </div>
      )}
    </ApiForm>
  );
}
