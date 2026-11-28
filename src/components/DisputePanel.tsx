"use client";

import { useEffect, useState } from "react";
import { apiCall } from "@/lib/client/api";
import ApiForm from "./ApiForm";

type State = { canDispute: boolean; dispute: null | { status: string; reason?: string; refundMinor?: number; resolution?: string | null } };

const STATUS: Record<string, string> = { open: "Being reviewed by our team", resolved_refund: "Resolved with a refund", resolved_no_refund: "Resolved" };

export default function DisputePanel({ bookingId }: { bookingId: string }) {
  const [s, setS] = useState<State | null>(null);
  const load = () => apiCall<State>(`/bookings/${bookingId}/dispute`).then((r) => r.ok && setS(r.data));
  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bookingId]);
  if (!s) return null;
  if (s.dispute) {
    return (
      <div className="card stack">
        <p style={{ margin: 0 }}>Problem reported: <strong>{STATUS[s.dispute.status] ?? s.dispute.status}</strong></p>
        {s.dispute.resolution ? <p style={{ margin: 0 }}>{s.dispute.resolution}</p> : null}
      </div>
    );
  }
  if (!s.canDispute) return null;
  return (
    <details className="card">
      <summary style={{ fontWeight: 600, cursor: "pointer", minHeight: 32 }}>Report a problem with this day</summary>
      <ApiForm
        path={`/bookings/${bookingId}/dispute`}
        submitLabel="Send to Shadowday"
        onDone={() => load()}
        toBody={(f) => ({ reason: String(f.get("reason") ?? ""), details: String(f.get("details") ?? "") })}
      >
        {(errors) => (
          <>
            <div className="field">
              <label htmlFor={`dr-${bookingId}`}>What happened?</label>
              <select id={`dr-${bookingId}`} name="reason" required>
                <option value="">Choose one</option>
                <option value="not_as_described">The day was very different from the description</option>
                <option value="lead_no_show">The Lead didn&apos;t turn up</option>
                <option value="cut_short">The day was cut short</option>
                <option value="safety">I felt unsafe</option>
                <option value="other">Something else</option>
              </select>
            </div>
            <div className="field">
              <label htmlFor={`dd-${bookingId}`}>Tell us more</label>
              <textarea id={`dd-${bookingId}`} name="details" rows={4} minLength={10} maxLength={2000} required aria-invalid={errors.details ? true : undefined} />
              {errors.details ? <span className="error" role="alert">{errors.details}</span> : null}
            </div>
            <p className="muted" style={{ margin: 0 }}>You can report a problem up to 7 days after the day. If you feel unsafe now, call 112.</p>
          </>
        )}
      </ApiForm>
    </details>
  );
}
