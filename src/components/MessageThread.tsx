"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { apiCall } from "@/lib/client/api";
import ReportButton from "./ReportButton";

type Msg = { _id: string; senderRole: string; mine: boolean; body: string; hidden: boolean; masked: boolean; createdAt: string };

const ROLE: Record<string, string> = { guest: "Guest", guardian: "Guardian", lead: "Lead", org: "School/employer", shadowday: "Shadowday" };

// Booking messages. Refreshes every 20 seconds while the tab is visible.
export default function MessageThread({ bookingId }: { bookingId: string }) {
  const [items, setItems] = useState<Msg[]>([]);
  const [canSend, setCanSend] = useState(false);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);

  const load = useCallback(async () => {
    const r = await apiCall<{ items: Msg[]; canSend: boolean }>(`/bookings/${bookingId}/messages`);
    if (r.ok) {
      setItems(r.data.items);
      setCanSend(r.data.canSend);
    } else setError(r.error);
  }, [bookingId]);

  useEffect(() => {
    load();
    const t = setInterval(() => {
      if (document.visibilityState === "visible") load();
    }, 20_000);
    return () => clearInterval(t);
  }, [load]);

  async function send() {
    if (!text.trim()) return;
    setBusy(true);
    setError(null);
    const r = await apiCall<{ message: Msg }>(`/bookings/${bookingId}/messages`, { body: { body: text } });
    setBusy(false);
    if (!r.ok) return setError(r.error);
    setItems((x) => [...x, r.data.message]);
    setText("");
    setNote(r.data.message.masked ? "We hid contact details in your message. Please keep conversations on Shadowday." : null);
    setTimeout(() => endRef.current?.scrollIntoView({ block: "nearest" }), 50);
  }

  return (
    <div className="stack">
      <ol aria-label="Messages" style={{ listStyle: "none", padding: 0, margin: 0, display: "flex", flexDirection: "column", gap: 8, maxHeight: 420, overflowY: "auto" }} tabIndex={0}>
        {items.length === 0 ? <li className="muted">No messages yet.</li> : null}
        {items.map((m) => (
          <li key={m._id} className="card" style={{ alignSelf: m.mine ? "flex-end" : "flex-start", maxWidth: "85%", background: m.mine ? "#FDECE3" : "var(--white)", padding: 12 }}>
            <span className="muted" style={{ fontSize: "0.85rem" }}>
              {m.mine ? "You" : ROLE[m.senderRole] ?? "Shadowday"} · {new Date(m.createdAt).toLocaleString("en-NG", { timeZone: "Africa/Lagos", dateStyle: "medium", timeStyle: "short" })}
            </span>
            <p style={{ margin: "4px 0 0", whiteSpace: "pre-wrap", fontStyle: m.hidden ? "italic" : undefined }}>{m.body}</p>
            {!m.mine && !m.hidden ? <ReportButton targetType="message" targetId={m._id} label="Report" /> : null}
          </li>
        ))}
      </ol>
      <div ref={endRef} />
      {canSend ? (
        <div className="stack">
          <div className="field">
            <label htmlFor={`msg-${bookingId}`}>Write a message</label>
            <span className="hint" id={`msg-hint-${bookingId}`}>Phone numbers, emails and links are hidden to keep everyone safe.</span>
            <textarea id={`msg-${bookingId}`} aria-describedby={`msg-hint-${bookingId}`} rows={3} maxLength={2000} value={text} onChange={(e) => setText(e.target.value)} />
          </div>
          <button type="button" className="btn btn-primary" style={{ alignSelf: "flex-start" }} onClick={send} disabled={busy || !text.trim()} aria-busy={busy}>
            {busy ? "Sending…" : "Send"}
          </button>
        </div>
      ) : (
        <p className="muted">Messages open once the booking is confirmed (for under 18s, after a guardian approves) and close if it&apos;s cancelled.</p>
      )}
      <div aria-live="polite">
        {error ? <p className="alert alert-error" role="alert">{error}</p> : null}
        {note ? <p className="alert" style={{ background: "#fff7ed", color: "#7c2d12" }}>{note}</p> : null}
      </div>
    </div>
  );
}
