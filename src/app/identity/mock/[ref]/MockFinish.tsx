"use client";

import { useState } from "react";
import { apiCall } from "@/lib/client/api";

export default function MockFinish({ providerRef }: { providerRef: string }) {
  const [msg, setMsg] = useState<string | null>(null);
  return (
    <div className="stack">
      <button
        type="button"
        className="btn btn-primary"
        style={{ alignSelf: "flex-start" }}
        onClick={async () => {
          const r = await apiCall(`/identity/mock/${encodeURIComponent(providerRef)}`, { body: {} });
          setMsg(r.ok ? "Done. You can close this page and go back to Shadowday." : r.error);
        }}
      >
        Finish test selfie check
      </button>
      <p role="status">{msg}</p>
    </div>
  );
}
