import type { InputHTMLAttributes } from "react";

// An accessible form field: a visible label tied to the input, an optional
// hint, and an error message announced to screen readers.
type Props = InputHTMLAttributes<HTMLInputElement> & { label: string; name: string; hint?: string; error?: string };

export default function Field({ label, name, hint, error, id, ...input }: Props) {
  const fieldId = id ?? `f-${name}`;
  const describedBy = [hint ? `${fieldId}-hint` : null, error ? `${fieldId}-error` : null].filter(Boolean).join(" ") || undefined;
  return (
    <div className="field">
      <label htmlFor={fieldId}>{label}</label>
      {hint ? <span id={`${fieldId}-hint`} className="hint">{hint}</span> : null}
      <input id={fieldId} name={name} aria-invalid={error ? true : undefined} aria-describedby={describedBy} {...input} />
      {error ? <span id={`${fieldId}-error`} className="error" role="alert">{error}</span> : null}
    </div>
  );
}
