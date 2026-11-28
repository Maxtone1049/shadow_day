"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Field from "@/components/Field";
import { apiCall, uploadFile } from "@/lib/client/api";

type Step = { time: string; activity: string };
type Initial = {
  title: string; career: string; area: string; city: string; summary: string; timeline: Step[]; task: string;
  priceMinor: number; maxGuests: number; photoUploadId: string | null; photoAlt: string; unavailableDates: string[];
  formats: ("virtual" | "physical")[]; virtualPriceMinor: number | null; virtualMinutes: number | null; venueType: string | null; inPersonAfterVirtual: boolean;
} | null;

const VENUES = [
  { value: "office_with_reception", label: "Office with a reception" },
  { value: "shared_workspace", label: "Shared workspace" },
  { value: "studio_or_workshop", label: "Studio or workshop" },
  { value: "outdoor_site", label: "Outdoor or site work" },
];

const DEFAULT_STEPS: Step[] = [
  { time: "9:00", activity: "Welcome, safety briefing and a tour" },
  { time: "11:00", activity: "Watch the work up close" },
  { time: "14:00", activity: "Your hands-on task" },
];

export default function ListingEditor({ listingId, initial, cities, careers }: { listingId: string | null; initial: Initial; cities: { slug: string; name: string }[]; careers: string[] }) {
  const router = useRouter();
  const [steps, setSteps] = useState<Step[]>(initial?.timeline ?? DEFAULT_STEPS);
  const [dates, setDates] = useState<string[]>(initial?.unavailableDates ?? []);
  const [newDate, setNewDate] = useState("");
  const [photoId, setPhotoId] = useState<string | null>(initial?.photoUploadId ?? null);
  const [photoNote, setPhotoNote] = useState<string | null>(initial?.photoUploadId ? "Photo added." : null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [fields, setFields] = useState<Record<string, string>>({});
  const [offerPhysical, setOfferPhysical] = useState(initial ? initial.formats.includes("physical") : true);
  const [offerVirtual, setOfferVirtual] = useState(initial ? initial.formats.includes("virtual") : false);
  const [afterVirtual, setAfterVirtual] = useState(initial?.inPersonAfterVirtual ?? false);
  const today = new Date().toISOString().slice(0, 10);

  async function onPhoto(file: File | undefined) {
    if (!file) return;
    setPhotoNote("Uploading…");
    const r = await uploadFile(file, "listingPhoto");
    if (r.ok) {
      setPhotoId(r.data.uploadId);
      setPhotoNote("Photo added. Describe it below.");
    } else setPhotoNote(r.error);
  }

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setDone(null);
    const f = new FormData(e.currentTarget);
    const body = {
      title: String(f.get("title") ?? ""),
      career: String(f.get("career") ?? ""),
      area: String(f.get("area") ?? ""),
      city: String(f.get("city") ?? ""),
      summary: String(f.get("summary") ?? ""),
      timeline: steps.filter((s) => s.time || s.activity),
      task: String(f.get("task") ?? ""),
      priceMinor: offerPhysical ? Math.round(Number(f.get("price") ?? 0) * 100) : 0,
      formats: [...(offerVirtual ? ["virtual"] : []), ...(offerPhysical ? ["physical"] : [])],
      virtualPriceMinor: offerVirtual ? Math.round(Number(f.get("virtualPrice") ?? 0) * 100) : null,
      virtualMinutes: offerVirtual ? Number(f.get("virtualMinutes") ?? 0) : null,
      venueType: offerPhysical ? String(f.get("venueType") ?? "") || null : null,
      inPersonAfterVirtual: offerVirtual && offerPhysical && afterVirtual,
      maxGuests: Number(f.get("maxGuests") ?? 1),
      photoUploadId: photoId,
      photoAlt: String(f.get("photoAlt") ?? ""),
      unavailableDates: dates,
    };
    const r = listingId
      ? await apiCall(`/lead/listings/${listingId}`, { method: "PATCH", body })
      : await apiCall<{ listingId: string }>("/lead/listings", { body });
    setBusy(false);
    if (!r.ok) {
      setError(r.error);
      setFields(r.fields ?? {});
      return;
    }
    setFields({});
    if (!listingId) {
      router.push("/lead/listings");
      router.refresh();
    } else {
      setDone("Saved.");
      router.refresh();
    }
  }

  return (
    <form onSubmit={submit} noValidate className="stack" style={{ gap: 16 }}>
      <Field label="Title" name="title" required maxLength={90} defaultValue={initial?.title} hint="e.g. A day in an Afrobeats recording studio" error={fields.title} />
      <Field label="Career" name="career" required maxLength={60} defaultValue={initial?.career} list="careers" error={fields.career} />
      <datalist id="careers">{careers.map((c) => <option key={c} value={c} />)}</datalist>
      <div className="row" style={{ alignItems: "flex-start" }}>
        <div style={{ flex: "1 1 200px" }}><Field label="Area" name="area" required maxLength={60} defaultValue={initial?.area} hint="Neighbourhood, e.g. Surulere. Your exact address is shared only with confirmed guests." error={fields.area} /></div>
        <div className="field" style={{ flex: "1 1 160px" }}>
          <label htmlFor="city">City</label>
          <select id="city" name="city" required defaultValue={initial?.city ?? ""} aria-invalid={fields.city ? true : undefined}>
            <option value="">Choose a city</option>
            {cities.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
          </select>
          {fields.city ? <span className="error" role="alert">{fields.city}</span> : null}
        </div>
      </div>
      <div className="field">
        <label htmlFor="summary">What the day is like</label>
        <textarea id="summary" name="summary" rows={5} required minLength={60} maxLength={1200} defaultValue={initial?.summary} aria-invalid={fields.summary ? true : undefined} />
        {fields.summary ? <span className="error" role="alert">{fields.summary}</span> : null}
      </div>

      <fieldset className="card stack" style={{ border: "1px solid var(--line)" }}>
        <legend style={{ fontWeight: 600, padding: "0 6px" }}>Timeline (3 to 12 steps)</legend>
        {steps.map((s, i) => (
          <div key={i} className="row" style={{ alignItems: "flex-end" }}>
            <div className="field" style={{ width: 110 }}>
              <label htmlFor={`t-${i}`}>Time</label>
              <input id={`t-${i}`} value={s.time} maxLength={5} placeholder="9:00" onChange={(e) => setSteps((x) => x.map((y, j) => (j === i ? { ...y, time: e.target.value } : y)))} />
            </div>
            <div className="field" style={{ flex: 1, minWidth: 200 }}>
              <label htmlFor={`a-${i}`}>Activity</label>
              <input id={`a-${i}`} value={s.activity} maxLength={140} onChange={(e) => setSteps((x) => x.map((y, j) => (j === i ? { ...y, activity: e.target.value } : y)))} />
            </div>
            <button type="button" className="btn btn-secondary" onClick={() => setSteps((x) => x.filter((_, j) => j !== i))} disabled={steps.length <= 3} aria-label={`Remove step ${i + 1}`}>Remove</button>
          </div>
        ))}
        {fields.timeline ? <span className="error" role="alert">{fields.timeline}</span> : null}
        {steps.length < 12 ? <button type="button" className="btn btn-secondary" style={{ alignSelf: "flex-start" }} onClick={() => setSteps((x) => [...x, { time: "", activity: "" }])}>Add a step</button> : null}
      </fieldset>

      <Field label="The hands-on task your guest will try" name="task" required maxLength={300} defaultValue={initial?.task} error={fields.task} />

      <fieldset className="card stack" style={{ border: "1px solid var(--line)" }}>
        <legend style={{ fontWeight: 600, padding: "0 6px" }}>Formats (choose at least one)</legend>
        <label className="check"><input type="checkbox" checked={offerPhysical} onChange={(e) => setOfferPhysical(e.target.checked)} /> <span>In person (6-hour day at your workplace)</span></label>
        {offerPhysical ? (
          <div className="row" style={{ alignItems: "flex-start" }}>
            <div style={{ flex: "1 1 200px" }}><Field label="In-person price per guest (₦)" name="price" type="number" min={5000} step={500} required defaultValue={initial && initial.formats.includes("physical") ? String(initial.priceMinor / 100) : "25000"} hint="The full price the guest pays. You receive 80%." error={fields.priceMinor} /></div>
            <div className="field" style={{ flex: "1 1 200px" }}>
              <label htmlFor="venueType">Type of venue</label>
              <span className="hint">Under 18s can only visit an office with a reception or a shared workspace.</span>
              <select id="venueType" name="venueType" required defaultValue={initial?.venueType ?? ""} aria-invalid={fields.venueType ? true : undefined}>
                <option value="">Choose a venue type</option>
                {VENUES.map((v) => <option key={v.value} value={v.value}>{v.label}</option>)}
              </select>
              {fields.venueType ? <span className="error" role="alert">{fields.venueType}</span> : null}
            </div>
          </div>
        ) : null}
        <label className="check"><input type="checkbox" checked={offerVirtual} onChange={(e) => setOfferVirtual(e.target.checked)} /> <span>Virtual (a video session from wherever you work)</span></label>
        {offerVirtual ? (
          <div className="row" style={{ alignItems: "flex-start" }}>
            <div style={{ flex: "1 1 200px" }}><Field label="Virtual price per guest (₦)" name="virtualPrice" type="number" min={2000} step={500} required defaultValue={initial?.virtualPriceMinor ? String(initial.virtualPriceMinor / 100) : "5000"} hint="Minimum ₦2,000. You receive 80%." error={fields.virtualPriceMinor} /></div>
            <div className="field" style={{ flex: "1 1 160px" }}>
              <label htmlFor="virtualMinutes">Session length</label>
              <select id="virtualMinutes" name="virtualMinutes" required defaultValue={String(initial?.virtualMinutes ?? 60)} aria-invalid={fields.virtualMinutes ? true : undefined}>
                {[60, 75, 90, 105, 120].map((m) => <option key={m} value={m}>{m} minutes</option>)}
              </select>
              {fields.virtualMinutes ? <span className="error" role="alert">{fields.virtualMinutes}</span> : null}
            </div>
          </div>
        ) : null}
        {offerVirtual && offerPhysical ? (
          <label className="check"><input type="checkbox" checked={afterVirtual} onChange={(e) => setAfterVirtual(e.target.checked)} /> <span>Only host guests in person after a virtual session together (they rated it 4 or 5, and you said you&apos;d host them again)</span></label>
        ) : null}
        {fields.formats ? <span className="error" role="alert">{fields.formats}</span> : null}
        {fields.inPersonAfterVirtual ? <span className="error" role="alert">{fields.inPersonAfterVirtual}</span> : null}
        {!offerVirtual && !offerPhysical ? <span className="error" role="alert">Choose at least one format.</span> : null}
      </fieldset>
      <Field label="Most guests at a time" name="maxGuests" type="number" min={1} max={12} required defaultValue={String(initial?.maxGuests ?? 1)} error={fields.maxGuests} />

      <fieldset className="card stack" style={{ border: "1px solid var(--line)" }}>
        <legend style={{ fontWeight: 600, padding: "0 6px" }}>Photo (optional)</legend>
        <div className="field">
          <label htmlFor="photo">Photo of your workplace</label>
          <span className="hint" id="photo-hint">JPG, PNG or WebP. Don&apos;t include other people without their permission, or anything confidential.</span>
          <input id="photo" type="file" accept="image/jpeg,image/png,image/webp" aria-describedby="photo-hint" onChange={(e) => onPhoto(e.target.files?.[0])} />
        </div>
        <p role="status" style={{ margin: 0 }}>{photoNote}</p>
        {photoId ? (
          <>
            <Field label="Describe the photo (for people who can't see it)" name="photoAlt" required maxLength={200} defaultValue={initial?.photoAlt} hint="e.g. Mixing desk and speakers in a small recording studio" error={fields.photoAlt} />
            <button type="button" className="btn btn-secondary" style={{ alignSelf: "flex-start" }} onClick={() => { setPhotoId(null); setPhotoNote(null); }}>Remove photo</button>
          </>
        ) : null}
      </fieldset>

      <fieldset className="card stack" style={{ border: "1px solid var(--line)" }}>
        <legend style={{ fontWeight: 600, padding: "0 6px" }}>Days you can&apos;t host</legend>
        <div className="row" style={{ alignItems: "flex-end" }}>
          <div className="field">
            <label htmlFor="newDate">Date</label>
            <input id="newDate" type="date" min={today} value={newDate} onChange={(e) => setNewDate(e.target.value)} />
          </div>
          <button type="button" className="btn btn-secondary" disabled={!newDate} onClick={() => { if (newDate && !dates.includes(newDate)) setDates((d) => [...d, newDate].sort()); setNewDate(""); }}>Block this date</button>
        </div>
        {dates.length === 0 ? <p className="muted" style={{ margin: 0 }}>None. Guests can book any date at least a day ahead.</p> : (
          <ul className="row" style={{ listStyle: "none", padding: 0, margin: 0 }}>
            {dates.map((d) => (
              <li key={d} className="row" style={{ gap: 4 }}>
                <span>{d}</span>
                <button type="button" className="btn btn-secondary" style={{ minHeight: 36, padding: "0 12px" }} onClick={() => setDates((x) => x.filter((y) => y !== d))} aria-label={`Unblock ${d}`}>×</button>
              </li>
            ))}
          </ul>
        )}
        <p className="muted" style={{ margin: 0 }}>Already-booked days aren&apos;t cancelled by blocking a date. Cancel those from Hosting (your guests get a full refund).</p>
      </fieldset>

      <div aria-live="polite">
        {error ? <p className="alert alert-error" role="alert">{error}</p> : null}
        {done ? <p className="alert alert-success">{done}</p> : null}
      </div>
      <button type="submit" className="btn btn-primary" disabled={busy} aria-busy={busy} style={{ alignSelf: "flex-start" }}>{busy ? "Saving…" : listingId ? "Save changes" : "Create listing"}</button>
    </form>
  );
}
