"use client";

import { useRouter } from "next/navigation";
import ApiForm from "@/components/ApiForm";
import Field from "@/components/Field";

export default function GroupBooking({ listings, members }: { listings: { id: string; title: string }[]; members: { id: string; label: string }[] }) {
  const router = useRouter();
  const min = new Date(Date.now() + 6 * 86_400_000).toISOString().slice(0, 10);
  return (
    <ApiForm
      path="/org/bookings"
      submitLabel="Book group day"
      successMessage={(d) => {
        const r = d as { consentsSent: number; missingGuardianContact: number };
        return `Booked. ${r.consentsSent} guardian approval requests sent.${r.missingGuardianContact ? ` ${r.missingGuardianContact} people have no guardian phone on file.` : ""}`;
      }}
      onDone={() => router.refresh()}
      toBody={(f) => ({
        listingId: String(f.get("listingId") ?? ""),
        startsAt: f.get("date") ? new Date(`${f.get("date")}T09:00:00+01:00`).toISOString() : "",
        memberIds: f.getAll("memberIds").map(String),
      })}
    >
      {(errors) => (
        <>
          <div className="field">
            <label htmlFor="listingId">Career</label>
            <select id="listingId" name="listingId" required aria-invalid={errors.listingId ? true : undefined}>
              <option value="">Choose a shadow day</option>
              {listings.map((l) => <option key={l.id} value={l.id}>{l.title}</option>)}
            </select>
          </div>
          <Field label="Date" name="date" type="date" min={min} required error={errors.startsAt} />
          <fieldset style={{ border: "none", padding: 0 }}>
            <legend style={{ fontWeight: 600 }}>Who is going? (up to 12)</legend>
            <div className="grid" style={{ gap: 4 }}>
              {members.map((m) => <label key={m.id} className="check"><input type="checkbox" name="memberIds" value={m.id} /> {m.label}</label>)}
            </div>
            {errors.memberIds ? <span className="error" role="alert">Choose between 1 and 12 people.</span> : null}
          </fieldset>
        </>
      )}
    </ApiForm>
  );
}
