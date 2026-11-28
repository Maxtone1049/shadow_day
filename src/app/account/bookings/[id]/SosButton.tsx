"use client";

import { useState } from "react";
import { apiCall } from "@/lib/client/api";

// SOS: location is requested only when pressed and only for this case. If the
// person refuses location, the alert is still sent without it.
export default function SosButton({ bookingId }: { bookingId: string }) {
  const [state, setState] = useState<"idle" | "confirm" | "sending" | "sent" | "error">("idle");
  const [msg, setMsg] = useState<string | null>(null);

  async function send() {
    setState("sending");
    const pos = await new Promise<GeolocationPosition | null>((resolve) => {
      if (!("geolocation" in navigator)) return resolve(null);
      navigator.geolocation.getCurrentPosition(resolve, () => resolve(null), { enableHighAccuracy: true, timeout: 8000 });
    });
    const r = await apiCall("/sos", {
      body: { bookingId, latitude: pos?.coords.latitude, longitude: pos?.coords.longitude },
    });
    if (r.ok) {
      setState("sent");
      setMsg("Our safety team has been alerted and will call you now. If you are in danger, call 112.");
    } else {
      setState("error");
      setMsg(`${r.error} Call 112 or our safety line now.`);
    }
  }

  return (
    <div className="stack">
      {state === "idle" ? <button type="button" className="btn btn-danger" onClick={() => setState("confirm")}>SOS: I need help</button> : null}
      {state === "confirm" ? (
        <div className="row">
          <button type="button" className="btn btn-danger" onClick={send} autoFocus>Send SOS now</button>
          <button type="button" className="btn btn-secondary" onClick={() => setState("idle")}>Cancel</button>
        </div>
      ) : null}
      {state === "sending" ? <p>Sending…</p> : null}
      <p role="status" aria-live="assertive">{msg}</p>
    </div>
  );
}
