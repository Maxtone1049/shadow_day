"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { COOKIE_CONSENT_VERSION } from "@/lib/business";

// Cookie consent, designed with no dark patterns:
// - Nothing optional runs until the person says yes.
// - "Reject" and "Accept" are the same size, colour weight and prominence.
// - No pre-ticked boxes, no "by continuing you agree", no repeated nagging.
// - The choice can be changed at any time from the footer.
// Shadowday currently sets ONLY essential cookies; this banner is ready for
// optional analytics if you add them later (see docs/THIRD_PARTY_SDK_AUDIT.md).

const COOKIE = "sd_consent";
export type CookieChoice = { analytics: boolean; version: string };

export function readChoice(): CookieChoice | null {
  if (typeof document === "undefined") return null;
  const raw = document.cookie.split("; ").find((c) => c.startsWith(`${COOKIE}=`))?.split("=")[1];
  if (!raw) return null;
  try {
    const parsed = JSON.parse(decodeURIComponent(raw)) as CookieChoice;
    return parsed.version === COOKIE_CONSENT_VERSION ? parsed : null;
  } catch {
    return null;
  }
}

function saveChoice(analytics: boolean) {
  const value = encodeURIComponent(JSON.stringify({ analytics, version: COOKIE_CONSENT_VERSION }));
  const secure = location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${COOKIE}=${value}; Max-Age=${60 * 60 * 24 * 180}; Path=/; SameSite=Lax${secure}`;
  void fetch("/api/v1/cookie-consent", {
    method: "POST",
    credentials: "same-origin",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ analytics, version: COOKIE_CONSENT_VERSION }),
  }).catch(() => undefined);
  window.dispatchEvent(new CustomEvent("sd-consent-changed", { detail: { analytics } }));
}

export default function CookieBanner() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    setOpen(!readChoice());
    const reopen = () => setOpen(true);
    window.addEventListener("sd-open-cookie-settings", reopen);
    return () => window.removeEventListener("sd-open-cookie-settings", reopen);
  }, []);

  if (!open) return null;
  const choose = (analytics: boolean) => {
    saveChoice(analytics);
    setOpen(false);
  };

  return (
    <section className="cookie-banner" role="region" aria-labelledby="cookie-title">
      <h2 id="cookie-title" style={{ fontSize: "1.1rem" }}>Cookies on Shadowday</h2>
      <p>
        We use essential cookies to keep you signed in and secure. With your permission we&apos;d also like to use
        analytics cookies to understand which pages help people. Read our <Link href="/legal/cookies">Cookie Policy</Link>.
      </p>
      <div className="row">
        <button type="button" className="btn btn-secondary" onClick={() => choose(false)}>Reject analytics</button>
        <button type="button" className="btn btn-secondary" onClick={() => choose(true)}>Accept analytics</button>
      </div>
    </section>
  );
}
