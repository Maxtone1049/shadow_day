"use client";

import { useState } from "react";
import { apiCall } from "@/lib/client/api";

const REASONS = [
  ["contact_details", "Sharing contact details or asking to meet off Shadowday"],
  ["harassment", "Harassment or bullying"],
  ["inappropriate", "Inappropriate or offensive"],
  ["false_information", "False or misleading"],
  ["safety", "Safety concern"],
  ["other", "Something else"],
] as const;

export default function ReportButton({ targetType, targetId, label = "Report" }: { targetType: "message" | "review" | "listing" | "user"; targetId: string; label?: string }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<string>("");
  const [details, setDetails] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  if (msg) return <p role="status" style={{ margin: "6px 0 0", fontSize: "0.9rem" }}>{msg}</p>;
  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} style={{ background: "none", border: "none", padding: "6px 0 0", color: "var(--accent-dark)", textDecoration: "underline", cursor: "pointer", fontSize: "0.9rem", minHeight: 32 }}>
        {label}
      </button>
    );
  }
  const fid = `rep-${targetId}`;
  return (
    <form
      className="stack"
      style={{ marginTop: 8 }}
      onSubmit={async (e) => {
        e.preventDefault();
        const r = await apiCall<{ message: string }>("/reports", { body: { targetType, targetId, reason, details } });
        setMsg(r.ok ? r.data.message : r.status === 401 ? "Please sign in to report this." : r.error);
      }}
    >
      <div className="field">
        <label htmlFor={fid}>Why are you reporting this?</label>
        <select id={fid} required value={reason} onChange={(e) => setReason(e.target.value)}>
          <option value="">Choose a reason</option>
          {REASONS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
      </div>
      <div className="field">
        <label htmlFor={`${fid}-d`}>Details (optional)</label>
        <textarea id={`${fid}-d`} rows={2} maxLength={1000} value={details} onChange={(e) => setDetails(e.target.value)} />
      </div>
      <div className="row">
        <button type="submit" className="btn btn-secondary" disabled={!reason}>Send report</button>
        <button type="button" className="btn btn-secondary" onClick={() => setOpen(false)}>Cancel</button>
      </div>
    </form>
  );
}
