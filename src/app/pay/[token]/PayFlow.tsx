"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { apiCall } from "@/lib/client/api";
import ApiForm from "@/components/ApiForm";
import Field from "@/components/Field";
import { formatMoney } from "@/lib/core/money";

type Info = { childFirstName: string; career: string; area: string; city: string; startsAt: string; priceMinor: number; currency: "NGN" | "GBP" | "USD"; paid: boolean; cancelled: boolean };

function isPaystackUrl(u: string): boolean {
  try {
    const url = new URL(u);
    return url.protocol === "https:" && (url.hostname === "checkout.paystack.com" || url.hostname.endsWith(".paystack.com"));
  } catch {
    return false;
  }
}

export default function PayFlow({ token }: { token: string }) {
  const base = `/pay/${encodeURIComponent(token)}`;
  const [info, setInfo] = useState<Info | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiCall<Info>(base).then((r) => (r.ok ? setInfo(r.data) : setError("This link has expired or is not valid.")));
  }, [base]);

  if (error) return <p className="alert alert-error" role="alert">{error}</p>;
  if (!info) return <p aria-live="polite">Loading…</p>;
  if (info.cancelled) return <p className="alert">This booking was cancelled. Nothing more to do.</p>;
  if (info.paid) return <p className="alert alert-success">Payment received, thank you. We&apos;ll text you a separate link to approve {info.childFirstName}&apos;s day. Nothing goes ahead without your approval, and you get a full refund if you don&apos;t approve.</p>;

  const when = new Intl.DateTimeFormat("en-NG", { dateStyle: "full", timeStyle: "short", timeZone: "Africa/Lagos" }).format(new Date(info.startsAt));
  return (
    <div className="stack" style={{ gap: 20 }}>
      <p>{info.childFirstName} would like to shadow a <strong>{info.career}</strong> in {info.area}, {info.city} on {when}.</p>
      <section className="card stack" aria-labelledby="price-h">
        <h2 id="price-h" style={{ fontSize: "1.2rem" }}>Price</h2>
        <div className="row" style={{ justifyContent: "space-between" }}><span>Shadow day</span><span>{formatMoney(info.priceMinor, info.currency)}</span></div>
        <div className="row" style={{ justifyContent: "space-between" }}><span>Booking fee</span><span>{formatMoney(0, info.currency)}</span></div>
        <div className="row" style={{ justifyContent: "space-between", fontWeight: 700 }}><span>Total</span><span>{formatMoney(info.priceMinor, info.currency)}</span></div>
      </section>
      <p>After paying, we&apos;ll text you a link to approve the day. If you don&apos;t approve, you get a full refund. See the <Link href="/legal/refunds" target="_blank">Refund Policy</Link>.</p>
      <ApiForm
        path={base}
        submitLabel="Continue to secure payment"
        successMessage={() => "Taking you to Paystack…"}
        toBody={(f) => ({ email: String(f.get("email") ?? "") })}
        onDone={(d) => {
          const url = (d as { paymentUrl?: string }).paymentUrl ?? "";
          if (isPaystackUrl(url)) window.location.assign(url);
        }}
      >
        {(errors) => (
          <Field label="Your email (for the Paystack receipt)" name="email" type="email" autoComplete="email" required maxLength={254} error={errors.email} hint="Sent to Paystack for your receipt. Shadowday doesn't keep it." />
        )}
      </ApiForm>
      <p className="muted">Don&apos;t want to pay? Simply close this page. Nothing is booked.</p>
    </div>
  );
}
