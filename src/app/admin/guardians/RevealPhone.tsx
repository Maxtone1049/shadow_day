"use client";

import { useState } from "react";
import { apiCall } from "@/lib/client/api";

// Fetches the guardian's phone only when staff ask for it (audited on the server).
export default function RevealPhone({ verificationId }: { verificationId: string }) {
  const [phone, setPhone] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  if (phone) return <a href={`tel:${phone}`}>{phone}</a>;
  return (
    <>
      <button type="button" className="btn btn-secondary" style={{ minHeight: 36 }} onClick={async () => {
        const r = await apiCall<{ phone: string }>(`/admin/guardians/${verificationId}`, { method: "GET" });
        if (r.ok) setPhone(r.data.phone); else setErr(r.error);
      }}>Show phone number</button>
      {err ? <span className="error" role="alert"> {err}</span> : null}
    </>
  );
}
