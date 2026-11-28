"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { apiCall } from "@/lib/client/api";

// Sends in batches of 100 until done, showing progress. Can be stopped and resumed.
export default function SendCampaign({ id }: { id: string }) {
  const router = useRouter();
  const [state, setState] = useState<"idle" | "confirm" | "sending" | "stopped">("idle");
  const [sent, setSent] = useState(0);
  const [msg, setMsg] = useState<string | null>(null);
  const stop = useRef(false);

  async function run() {
    stop.current = false;
    setState("sending");
    for (;;) {
      if (stop.current) return setState("stopped");
      const r = await apiCall<{ totalSent: number; done: boolean }>(`/admin/comms/${id}`, { method: "POST", body: {} });
      if (!r.ok) {
        setMsg(r.error);
        return setState("stopped");
      }
      setSent(r.data.totalSent);
      if (r.data.done) {
        setMsg(`Finished: ${r.data.totalSent} emails sent.`);
        router.refresh();
        return setState("idle");
      }
    }
  }

  return (
    <div className="row">
      {state === "idle" || state === "stopped" ? <button type="button" className="btn btn-primary" onClick={() => setState("confirm")}>{state === "stopped" ? "Resume sending" : "Send"}</button> : null}
      {state === "confirm" ? (
        <>
          <button type="button" className="btn btn-primary" onClick={run}>Yes, send now</button>
          <button type="button" className="btn btn-secondary" onClick={() => setState("idle")}>Cancel</button>
        </>
      ) : null}
      {state === "sending" ? <button type="button" className="btn btn-secondary" onClick={() => { stop.current = true; }}>Stop</button> : null}
      <span role="status" aria-live="polite">{state === "sending" ? `Sending… ${sent} sent` : msg}</span>
    </div>
  );
}
