"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { apiCall } from "@/lib/client/api";

export default function LeadCancel({ bookingId }: { bookingId: string }) {
  const router = useRouter();
  const [confirm, setConfirm] = useState(false);
  const [reason, setReason] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  if (!confirm) return <button type="button" className="btn btn-secondary" style={{ alignSelf: "flex-start" }} onClick={() => setConfirm(true)}>Cancel this day</button>;
  return (
    <div className="stack">
      <div className="field">
        <label htmlFor={`lc-${bookingId}`}>Reason (kept on the booking record; your guest is told the day is cancelled and refunded)</label>
        <textarea id={`lc-${bookingId}`} rows={2} maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} />
      </div>
      <div className="row">
        <button type="button" className="btn btn-danger" onClick={async () => {
          const r = await apiCall(`/bookings/${bookingId}`, { method: "PATCH", body: { action: "cancel", reason: reason || undefined } });
          setMsg(r.ok ? "Cancelled. Your guest gets a full refund." : r.error);
          if (r.ok) router.refresh();
        }}>Yes, cancel and refund</button>
        <button type="button" className="btn btn-secondary" onClick={() => setConfirm(false)}>Keep it</button>
      </div>
      <p role="status">{msg}</p>
    </div>
  );
}
