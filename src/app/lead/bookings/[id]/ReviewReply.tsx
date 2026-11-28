"use client";

import { useRouter } from "next/navigation";
import ApiForm from "@/components/ApiForm";

export default function ReviewReply({ reviewId }: { reviewId: string }) {
  const router = useRouter();
  return (
    <ApiForm path={`/reviews/${reviewId}/reply`} submitLabel="Post public reply" successMessage={() => "Reply posted."} onDone={() => router.refresh()} toBody={(f) => ({ reply: String(f.get("reply") ?? "") })}>
      {(errors) => (
        <div className="field">
          <label htmlFor={`rr-${reviewId}`}>Reply publicly (once)</label>
          <textarea id={`rr-${reviewId}`} name="reply" rows={3} maxLength={1000} required aria-invalid={errors.reply ? true : undefined} />
        </div>
      )}
    </ApiForm>
  );
}
