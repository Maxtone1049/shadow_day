"use client";

import { useState, type ChangeEvent } from "react";
import { apiCall } from "@/lib/client/api";

export default function EmailPrefs({ initial }: { initial: boolean }) {
  const [on, setOn] = useState(initial);
  const [msg, setMsg] = useState<string | null>(null);
  return (
    <div className="stack">
      <label className="check">
        <input
          type="checkbox"
          checked={on}
          onChange={async (e: ChangeEvent<HTMLInputElement>) => {
            const next = e.target.checked;
            setOn(next);
            const r = await apiCall("/me", { method: "PATCH", body: { marketingOptIn: next } });
            if (!r.ok) {
              setOn(!next);
              setMsg(r.error);
            } else setMsg(next ? "You'll get news about new careers and drops." : "Marketing emails are off.");
          }}
        />
        <span>Email me about new careers and drops (optional)</span>
      </label>
      <p className="muted" style={{ margin: 0 }}>Booking and account emails are always sent because you need them.</p>
      <p aria-live="polite" style={{ margin: 0 }}>{msg}</p>
    </div>
  );
}
