"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { apiCall } from "@/lib/client/api";

export default function DeleteDrop({ id }: { id: string }) {
  const router = useRouter();
  const [msg, setMsg] = useState<string | null>(null);
  return (
    <div className="row">
      <button type="button" className="btn btn-secondary" style={{ alignSelf: "flex-start" }} onClick={async () => {
        const r = await apiCall(`/admin/drops/${id}`, { method: "DELETE" });
        if (r.ok) router.refresh(); else setMsg(r.error);
      }}>Delete drop</button>
      <span role="status">{msg}</span>
    </div>
  );
}
