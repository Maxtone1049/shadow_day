"use client";

import Link from "next/link";
import { useState } from "react";
import ApiForm from "@/components/ApiForm";
import Field from "@/components/Field";
import { formatMoney, type Currency } from "@/lib/core/money";

export type FormatOption = {
  format: "virtual" | "physical";
  priceMinor: number;
  minutes: number;
  needs: string;
  nextStep: string | null; // why this format can't be booked yet (the server checks again)
  verifyLink: boolean;
};

// Only send people to the real Paystack checkout (never to a URL we didn't expect).
function isPaystackUrl(u: string): boolean {
  try {
    const url = new URL(u);
    return url.protocol === "https:" && (url.hostname === "checkout.paystack.com" || url.hostname.endsWith(".paystack.com"));
  } catch {
    return false;
  }
}

// Virtual sessions: on the hour or half hour, 8:00 to 19:00 Lagos time.
const VIRTUAL_TIMES = Array.from({ length: 23 }, (_, i) => `${String(8 + Math.floor(i / 2)).padStart(2, "0")}:${i % 2 ? "30" : "00"}`);

export default function BookForm({ listingId, minor, currency, options }: { listingId: string; minor: boolean; currency: Currency; options: FormatOption[] }) {
  const firstOpen = options.find((o) => !o.nextStep) ?? options[0];
  const [format, setFormat] = useState<FormatOption["format"] | undefined>(firstOpen?.format);
  const chosen = options.find((o) => o.format === format);
  const min = new Date(Date.now() + 2 * 86_400_000).toISOString().slice(0, 10);
  if (!options.length) return <p className="alert">This listing isn&apos;t taking bookings right now.</p>;
  const guardianPays = minor && format === "physical";

  return (
    <div className="stack" style={{ gap: 20 }}>
      <fieldset className="card stack" style={{ border: "1px solid var(--line)" }}>
        <legend style={{ fontWeight: 600, padding: "0 6px" }}>How would you like to join?</legend>
        {options.map((o) => (
          <label key={o.format} className="check" style={{ alignItems: "flex-start" }}>
            <input type="radio" name="formatChoice" value={o.format} checked={format === o.format} onChange={() => setFormat(o.format)} />
            <span className="stack" style={{ gap: 2 }}>
              <strong>{o.format === "virtual" ? `Virtual session, ${o.minutes} minutes` : "In person, 6 hours"} · {formatMoney(o.priceMinor, currency)}</strong>
              <span className="muted">{o.needs}</span>
              {o.nextStep ? (
                <span style={{ color: "#7c2d12" }}>{o.nextStep}{o.verifyLink ? <> <Link href="/account/verify">Verify my ID</Link></> : null}</span>
              ) : null}
            </span>
          </label>
        ))}
      </fieldset>

      {chosen ? (
        <section className="card stack" aria-labelledby="summary">
          <h2 id="summary" style={{ fontSize: "1.2rem" }}>Price summary</h2>
          <div className="row" style={{ justifyContent: "space-between" }}><span>{chosen.format === "virtual" ? "Virtual session" : "Shadow day"}</span><span>{formatMoney(chosen.priceMinor, currency)}</span></div>
          <div className="row" style={{ justifyContent: "space-between" }}><span>Booking fee</span><span>{formatMoney(0, currency)}</span></div>
          {chosen.format === "physical" ? <div className="row" style={{ justifyContent: "space-between" }}><span>Day insurance</span><span>Included</span></div> : null}
          <div className="row" style={{ justifyContent: "space-between", fontWeight: 700, borderTop: "1px solid var(--line)", paddingTop: 8 }}><span>Total</span><span>{formatMoney(chosen.priceMinor, currency)}</span></div>
        </section>
      ) : null}

      {chosen && !chosen.nextStep ? (
        <ApiForm
          path="/bookings"
          submitLabel={guardianPays ? "Send to my parent or guardian" : "Continue to secure payment"}
          successMessage={(d) => (d as { guardianPays?: boolean }).guardianPays
            ? "Booked. We've texted your parent or guardian a link to review and pay. You'll see the day in your account once they do."
            : "Taking you to Paystack…"}
          toBody={(f) => {
            const date = String(f.get("date") ?? "");
            // In-person days start at 09:00 Lagos time (UTC+1); virtual sessions at the chosen time.
            const time = chosen.format === "virtual" ? String(f.get("time") ?? "") : "09:00";
            const startsAt = date && time ? new Date(`${date}T${time}:00+01:00`).toISOString() : "";
            return { listingId, format: chosen.format, startsAt, acceptRules: f.get("acceptRules") === "on" };
          }}
          onDone={(d) => {
            const url = (d as { paymentUrl?: string }).paymentUrl ?? "";
            if (isPaystackUrl(url)) window.location.assign(url);
          }}
        >
          {(errors) => (
            <>
              <Field label="Date" name="date" type="date" min={min} required hint={chosen.format === "physical" ? "In-person days start at 9:00am." : undefined} error={errors.startsAt} />
              {chosen.format === "virtual" ? (
                <div className="field">
                  <label htmlFor="time">Start time (Lagos time)</label>
                  <select id="time" name="time" required defaultValue="">
                    <option value="" disabled>Choose a time</option>
                    {VIRTUAL_TIMES.map((t) => <option key={t} value={t}>{t}</option>)}
                  </select>
                </div>
              ) : null}
              <label className="check">
                <input type="checkbox" name="acceptRules" required />
                <span>I agree to the <Link href="/legal/terms" target="_blank">Shadow rules</Link>: observe, follow safety instructions, and only film with permission.</span>
              </label>
              {errors.acceptRules ? <span className="error" role="alert">{errors.acceptRules}</span> : null}
              {guardianPays ? (
                <p className="muted" style={{ margin: 0 }}>Your parent or guardian pays for in-person days. We&apos;ll text them a link to review, pay and approve this day. If they don&apos;t approve, they get a full refund.</p>
              ) : (
                <>
                  {minor ? <p className="muted" style={{ margin: 0 }}>We&apos;ll text your parent or guardian to approve this session. If they don&apos;t, you get a full refund.</p> : null}
                  <p className="muted" style={{ margin: 0 }}>You&apos;ll pay on Paystack&apos;s secure page. We never see your card details.</p>
                </>
              )}
            </>
          )}
        </ApiForm>
      ) : null}
    </div>
  );
}
