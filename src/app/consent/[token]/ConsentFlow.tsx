"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { apiCall } from "@/lib/client/api";
import ApiForm from "@/components/ApiForm";
import Field from "@/components/Field";
import GuardianIdCheck, { type IdCheckInfo } from "./GuardianIdCheck";

type Info = {
  kind: "account" | "booking";
  childFirstName: string;
  signed: boolean;
  idCheck: IdCheckInfo | null;
  day: null | { career: string; area: string; city: string; startsAt: string; endsAt: string; timeline: { time: string; activity: string }[]; task: string; groupSize: number };
};

export default function ConsentFlow({ token }: { token: string }) {
  const base = `/consent/${encodeURIComponent(token)}`;
  const [info, setInfo] = useState<Info | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [codeSent, setCodeSent] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    apiCall<Info>(base).then((r) => (r.ok ? setInfo(r.data) : setError("This link has expired or is not valid. Ask for a new one from the Shadowday app.")));
  }, [base]);

  if (error) return <p className="alert alert-error" role="alert">{error}</p>;
  if (!info) return <p aria-live="polite">Loading…</p>;
  if (info.signed || done) {
    const idCheck = info.idCheck ?? (info.kind === "account" ? { available: true, status: null, videoCallStatus: null } : null);
    return (
      <div className="stack" style={{ gap: 20 }}>
        <p className="alert alert-success">Thank you. Your approval for {info.childFirstName} is recorded. You can withdraw it at any time by emailing us.</p>
        {info.kind === "account" && idCheck ? <GuardianIdCheck base={base} childFirstName={info.childFirstName} idCheck={idCheck} /> : null}
      </div>
    );
  }

  const when = info.day ? new Intl.DateTimeFormat("en-NG", { dateStyle: "full", timeStyle: "short", timeZone: "Africa/Lagos" }).format(new Date(info.day.startsAt)) : null;
  return (
    <div className="stack" style={{ gap: 20 }}>
      {info.kind === "account" ? (
        <p>{info.childFirstName} (aged 15 to 17) wants to use Shadowday to book days shadowing professionals. Please review and decide.</p>
      ) : (
        <p>{info.childFirstName} wants to shadow a <strong>{info.day?.career}</strong> in {info.day?.area}, {info.day?.city} on {when}{info.day && info.day.groupSize > 1 ? ` with a school group of ${info.day.groupSize}` : ""}.</p>
      )}
      {info.day ? (
        <section className="card stack" aria-labelledby="plan">
          <h2 id="plan" style={{ fontSize: "1.2rem" }}>The plan for the day</h2>
          <ol style={{ paddingLeft: 20, margin: 0 }}>{info.day.timeline.map((t) => <li key={t.time + t.activity}><strong>{t.time}</strong> {t.activity}</li>)}</ol>
          <p style={{ margin: 0 }}>Hands-on task: {info.day.task}</p>
        </section>
      ) : null}
      <section aria-labelledby="what">
        <h2 id="what" style={{ fontSize: "1.2rem" }}>What you&apos;re agreeing to</h2>
        <ul>
          <li>We store {info.childFirstName}&apos;s first name, email and bookings, and your phone number, only to run Shadowday.</li>
          <li>The Lead is verified and never sees your child&apos;s contact details. Day insurance and a 24/7 safety line are included.</li>
          <li>We never send marketing to under 18s. You can withdraw consent or ask us to delete the data at any time.</li>
        </ul>
        <p>Read the <Link href="/legal/parental-consent" target="_blank">parental consent page</Link> and <Link href="/legal/privacy" target="_blank">Privacy Policy</Link>.</p>
      </section>

      {!codeSent ? (
        <button
          type="button"
          className="btn btn-primary"
          style={{ alignSelf: "flex-start" }}
          onClick={async () => {
            const r = await apiCall(`${base}/otp`, { body: {} });
            if (r.ok) setCodeSent(true);
            else setError(r.error);
          }}
        >
          Text me a code to approve
        </button>
      ) : (
        <ApiForm
          path={base}
          submitLabel="I approve"
          onDone={() => {
            setDone(true);
            // Reload so the optional ID-check step shows its real status.
            apiCall<Info>(base).then((r) => { if (r.ok) setInfo(r.data); });
          }}
          toBody={(f) => ({
            code: String(f.get("code") ?? "").replace(/\s/g, ""),
            guardianName: String(f.get("guardianName") ?? ""),
            relationship: String(f.get("relationship") ?? ""),
            filmingAllowed: f.get("filming") === "yes",
          })}
        >
          {(errors) => (
            <>
              <Field label="Your first name" name="guardianName" autoComplete="given-name" required maxLength={50} error={errors.guardianName} />
              <fieldset style={{ border: "none", padding: 0 }}>
                <legend style={{ fontWeight: 600 }}>You are {info.childFirstName}&apos;s</legend>
                <label className="check"><input type="radio" name="relationship" value="parent" required /> Parent</label>
                <label className="check"><input type="radio" name="relationship" value="legal_guardian" /> Legal guardian</label>
                {errors.relationship ? <span className="error" role="alert">Choose one.</span> : null}
              </fieldset>
              <fieldset style={{ border: "none", padding: 0 }}>
                <legend style={{ fontWeight: 600 }}>Photos and video of {info.childFirstName} during the day</legend>
                <label className="check"><input type="radio" name="filming" value="no" defaultChecked /> No, don&apos;t allow filming</label>
                <label className="check"><input type="radio" name="filming" value="yes" /> Yes, allow photos and video</label>
              </fieldset>
              <Field label="Code from the text message" name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} required error={errors.code} />
            </>
          )}
        </ApiForm>
      )}
      <p className="muted">Don&apos;t approve? Simply close this page. Nothing is booked without your approval, and any payment is refunded in full.</p>
    </div>
  );
}
