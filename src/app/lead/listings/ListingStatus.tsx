"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { apiCall } from "@/lib/client/api";

export default function ListingStatus({ id, status }: { id: string; status: string }) {
  const router = useRouter();
  const [msg, setMsg] = useState<string | null>(null);
  const next = status === "published" ? "paused" : "published";
  return (
    <>
      <button
        type="button"
        className="btn btn-secondary"
        onClick={async () => {
          const r = await apiCall(`/lead/listings/${id}`, { method: "POST", body: { status: next } });
          if (r.ok) router.refresh();
          else setMsg(r.error);
        }}
      >
        {next === "paused" ? "Pause bookings" : "Go live again"}
      </button>
      <span role="status">{msg}</span>
    </>
  );
}
