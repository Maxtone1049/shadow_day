"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { apiCall } from "@/lib/client/api";

// Private answer used for hybrid bookings: a guest who rated a virtual session
// 4+ and that you'd host again can book you in person.
export default function HostAgain({ bookingId, current }: { bookingId: string; current: boolean | null }) {
  const router = useRouter();
  const [msg, setMsg] = useState<string | null>(null);
  async function answer(wouldHostAgain: boolean) {
    const r = await apiCall(`/bookings/${bookingId}/host-again`, { body: { wouldHostAgain } });
    setMsg(r.ok ? "Saved." : r.error);
    if (r.ok) router.refresh();
  }
  return (
    <div className="stack" style={{ gap: 8 }}>
      <p style={{ margin: 0 }}>{current === null ? "Would you host this guest again?" : `You said: ${current ? "yes" : "no"}. You can change your answer.`}</p>
      <div className="row">
        <button type="button" className="btn btn-secondary" aria-pressed={current === true} onClick={() => answer(true)}>Yes</button>
        <button type="button" className="btn btn-secondary" aria-pressed={current === false} onClick={() => answer(false)}>No</button>
      </div>
      <p className="muted" style={{ margin: 0 }}>Private: the guest doesn&apos;t see this. After a virtual session, &quot;yes&quot; plus a 4 or 5 rating from them lets them book you in person.</p>
      <p role="status" style={{ margin: 0 }}>{msg}</p>
    </div>
  );
}
