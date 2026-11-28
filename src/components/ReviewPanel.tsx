"use client";

import { useEffect, useState } from "react";
import { apiCall } from "@/lib/client/api";
import ApiForm from "./ApiForm";

type State = { canReview: boolean; review: null | { rating: number; text: string; leadReply: string | null; careerFit?: number; hidden: boolean } };

function Scale({ name, legend, low, high }: { name: string; legend: string; low: string; high: string }) {
  return (
    <fieldset style={{ border: "none", padding: 0, margin: 0 }}>
      <legend style={{ fontWeight: 600, marginBottom: 6 }}>{legend}</legend>
      <div className="row" role="radiogroup" aria-label={legend}>
        {[1, 2, 3, 4, 5].map((n) => (
          <label key={n} className="check" style={{ alignItems: "center" }}>
            <input type="radio" name={name} value={n} required /> {n}
          </label>
        ))}
      </div>
      <span className="muted" style={{ fontSize: "0.9rem" }}>1 = {low}, 5 = {high}</span>
    </fieldset>
  );
}

export default function ReviewPanel({ bookingId }: { bookingId: string }) {
  const [s, setS] = useState<State | null>(null);
  const load = () => apiCall<State>(`/bookings/${bookingId}/review`).then((r) => r.ok && setS(r.data));
  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bookingId]);
  if (!s) return null;
  if (s.review) {
    return (
      <div className="card stack">
        <p style={{ margin: 0 }}>You rated this day <strong>{s.review.rating} out of 5</strong>{s.review.careerFit ? <> and career fit <strong>{s.review.careerFit} out of 5</strong> (only you see career fit)</> : null}.</p>
        {s.review.text ? <p style={{ margin: 0 }}>&ldquo;{s.review.text}&rdquo;</p> : null}
        {s.review.leadReply ? <p style={{ margin: 0 }}><strong>Lead&apos;s reply:</strong> {s.review.leadReply}</p> : null}
        {s.review.hidden ? <p className="muted" style={{ margin: 0 }}>This review was hidden by moderation.</p> : null}
      </div>
    );
  }
  if (!s.canReview) return <p className="muted">You can review this day after it ends, if you checked in.</p>;
  return (
    <ApiForm
      path={`/bookings/${bookingId}/review`}
      submitLabel="Post review"
      successMessage={() => "Thanks for your review."}
      onDone={() => load()}
      toBody={(f) => ({ rating: Number(f.get("rating")), careerFit: Number(f.get("careerFit")), text: String(f.get("text") ?? "") })}
    >
      {() => (
        <>
          <Scale name="rating" legend="How was your day with this Lead?" low="poor" high="excellent" />
          <Scale name="careerFit" legend="How well does this career fit you? (private)" low="not for me" high="this is it" />
          <div className="field">
            <label htmlFor={`rv-${bookingId}`}>Your review (optional, shown with your first name)</label>
            <textarea id={`rv-${bookingId}`} name="text" rows={4} maxLength={1500} />
          </div>
          <p className="muted" style={{ margin: 0 }}>Reviews are published as written. Shadowday never edits or pays for reviews.</p>
        </>
      )}
    </ApiForm>
  );
}
