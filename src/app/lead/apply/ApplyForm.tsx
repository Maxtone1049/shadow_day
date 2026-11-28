"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Field from "@/components/Field";
import { apiCall, uploadFile } from "@/lib/client/api";

export default function ApplyForm({ cities }: { cities: { slug: string; name: string }[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fields, setFields] = useState<Record<string, string>>({});

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setFields({});
    const f = new FormData(e.currentTarget);
    const idFile = f.get("idDocument");
    const proofFile = f.get("proof");
    if (!(idFile instanceof File) || idFile.size === 0 || !(proofFile instanceof File) || proofFile.size === 0) {
      setBusy(false);
      return setError("Please add both documents.");
    }
    const [idUp, proofUp] = await Promise.all([uploadFile(idFile, "leadIdDocument"), uploadFile(proofFile, "proofOfWork")]);
    if (!idUp.ok || !proofUp.ok) {
      setBusy(false);
      return setError((!idUp.ok ? idUp.error : !proofUp.ok ? proofUp.error : "") || "Upload failed.");
    }
    const r = await apiCall<{ message: string }>("/lead/application", {
      body: {
        career: String(f.get("career") ?? ""),
        workplace: String(f.get("workplace") ?? ""),
        city: String(f.get("city") ?? ""),
        yearsExperience: Number(f.get("yearsExperience") ?? 0),
        bio: String(f.get("bio") ?? ""),
        phone: String(f.get("phone") ?? ""),
        idDocumentUploadId: idUp.data.uploadId,
        proofUploadId: proofUp.data.uploadId,
        wantsTeens: f.get("wantsTeens") === "on",
        confirmAllowed: f.get("confirmAllowed") === "on",
      },
    });
    setBusy(false);
    if (!r.ok) {
      setError(r.error);
      setFields(r.fields ?? {});
      return;
    }
    router.push("/lead/listings");
    router.refresh();
  }

  return (
    <form onSubmit={submit} noValidate className="stack">
      <Field label="Your career or job title" name="career" required maxLength={60} placeholder="e.g. Music producer" error={fields.career} />
      <Field label="Where you work" name="workplace" required maxLength={100} hint="Company or studio name. Not shown publicly." error={fields.workplace} />
      <div className="field">
        <label htmlFor="city">City</label>
        <select id="city" name="city" required aria-invalid={fields.city ? true : undefined}>
          <option value="">Choose a city</option>
          {cities.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
        </select>
      </div>
      <Field label="Years of experience" name="yearsExperience" type="number" min={1} max={60} required error={fields.yearsExperience} />
      <div className="field">
        <label htmlFor="bio">About your work</label>
        <span className="hint" id="bio-hint">What you do day to day and why you&apos;d like to host. At least 40 characters.</span>
        <textarea id="bio" name="bio" rows={5} required minLength={40} maxLength={1500} aria-describedby="bio-hint" aria-invalid={fields.bio ? true : undefined} />
        {fields.bio ? <span className="error" role="alert">{fields.bio}</span> : null}
      </div>
      <Field label="Phone number" name="phone" type="tel" autoComplete="tel" required maxLength={20} hint="For our team and your safety contact on the day. Never shown to guests." error={fields.phone} />
      <div className="field">
        <label htmlFor="idDocument">ID document</label>
        <span className="hint" id="id-hint">NIN slip, passport, driver&apos;s licence or voter&apos;s card. JPG, PNG or PDF, up to 10 MB.</span>
        <input id="idDocument" name="idDocument" type="file" accept="image/jpeg,image/png,application/pdf" required aria-describedby="id-hint" />
      </div>
      <div className="field">
        <label htmlFor="proof">Proof of work</label>
        <span className="hint" id="proof-hint">A staff ID, employment letter or business registration. JPG, PNG or PDF, up to 10 MB.</span>
        <input id="proof" name="proof" type="file" accept="image/jpeg,image/png,application/pdf" required aria-describedby="proof-hint" />
      </div>
      <label className="check"><input type="checkbox" name="wantsTeens" /> <span>I&apos;d like to host guests aged 15 to 17 (extra checks and safeguarding guidance apply).</span></label>
      <label className="check"><input type="checkbox" name="confirmAllowed" required /> <span>My employer or workplace allows me to host guests, and I agree to the <Link href="/legal/terms" target="_blank">Terms</Link>.</span></label>
      {fields.confirmAllowed ? <span className="error" role="alert">{fields.confirmAllowed}</span> : null}
      <div aria-live="polite">{error ? <p className="alert alert-error" role="alert">{error}</p> : null}</div>
      <button type="submit" className="btn btn-primary" disabled={busy} aria-busy={busy} style={{ alignSelf: "flex-start" }}>{busy ? "Uploading…" : "Send application"}</button>
    </form>
  );
}
