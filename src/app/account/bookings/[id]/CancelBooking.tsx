"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { apiCall } from "@/lib/client/api";
import { formatMoney } from "@/lib/core/money";

export default function CancelBooking({ bookingId, currency }: { bookingId: string; currency: "NGN" | "GBP" | "USD" }) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  return (
    <div className="stack">
      {!confirming ? (
        <button type="button" className="btn btn-secondary" style={{ alignSelf: "flex-start" }} onClick={() => setConfirming(true)}>Cancel this booking</button>
      ) : (
        <div className="row">
          <button
            type="button"
            className="btn btn-danger"
            onClick={async () => {
              const r = await apiCall<{ refundMinor?: number; creditMinor?: number }>(`/bookings/${bookingId}`, { method: "PATCH", body: { action: "cancel" } });
              if (!r.ok) return setMsg(r.error);
              const refund = r.data.refundMinor ?? 0;
              const credit = r.data.creditMinor ?? 0;
              setMsg(refund > 0 ? `Cancelled. ${formatMoney(refund, currency)} will be refunded to your card.` : credit > 0 ? `Cancelled. ${formatMoney(credit, currency)} credit added to your account.` : "Cancelled.");
              router.refresh();
            }}
          >
            Yes, cancel
          </button>
          <button type="button" className="btn btn-secondary" onClick={() => setConfirming(false)}>Keep my booking</button>
        </div>
      )}
      <p aria-live="polite">{msg}</p>
    </div>
  );
}
