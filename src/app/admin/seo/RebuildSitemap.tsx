"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { apiCall } from "@/lib/client/api";

export default function RebuildSitemap() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  return (
    <div className="row">
      <button
        type="button"
        className="btn btn-primary"
        disabled={busy}
        aria-busy={busy}
        onClick={async () => {
          setBusy(true);
          const r = await apiCall<{ urlCount: number }>("/admin/seo/sitemap", { method: "POST", body: {} });
          setBusy(false);
          setMsg(r.ok ? `Sitemap rebuilt with ${r.data.urlCount} URLs.` : r.error);
          if (r.ok) router.refresh();
        }}
      >
        {busy ? "Rebuilding…" : "Rebuild sitemap.xml"}
      </button>
      <span role="status" aria-live="polite">{msg}</span>
    </div>
  );
}
