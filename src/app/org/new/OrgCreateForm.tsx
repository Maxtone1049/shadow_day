"use client";

import { useRouter } from "next/navigation";
import ApiForm from "@/components/ApiForm";
import Field from "@/components/Field";

export default function OrgCreateForm({ cities }: { cities: { slug: string; name: string }[] }) {
  const router = useRouter();
  return (
    <ApiForm
      path="/org"
      submitLabel="Create organisation"
      onDone={() => { router.push("/org"); router.refresh(); }}
      toBody={(f) => ({ name: String(f.get("name") ?? ""), type: String(f.get("type") ?? ""), city: String(f.get("city") ?? ""), website: String(f.get("website") ?? "") })}
    >
      {(errors) => (
        <>
          <Field label="Organisation name" name="name" required maxLength={120} error={errors.name} />
          <fieldset style={{ border: "none", padding: 0 }}>
            <legend style={{ fontWeight: 600 }}>Type</legend>
            <label className="check"><input type="radio" name="type" value="school" required /> School</label>
            <label className="check"><input type="radio" name="type" value="employer" /> Employer</label>
            {errors.type ? <span className="error" role="alert">Choose one.</span> : null}
          </fieldset>
          <div className="field">
            <label htmlFor="org-city">City</label>
            <select id="org-city" name="city" required>
              <option value="">Choose a city</option>
              {cities.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
            </select>
            {errors.city ? <span className="error" role="alert">{errors.city}</span> : null}
          </div>
          <Field label="Website" name="website" type="url" placeholder="https://" required maxLength={200} error={errors.website} hint="Helps us verify you quickly." />
        </>
      )}
    </ApiForm>
  );
}
