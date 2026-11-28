"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { apiCall } from "@/lib/client/api";

// A small accessible form wrapper: sends the fields as JSON to our API,
// disables the button while sending and announces the result to screen readers.
// Field errors from the server are passed back to the children via renderFields.
type Props = {
  path: string;
  method?: "POST" | "PATCH" | "PUT";
  submitLabel: string;
  toBody: (form: FormData) => unknown;
  onDone?: (data: unknown) => void;
  children: (fieldErrors: Record<string, string>) => ReactNode;
  successMessage?: (data: unknown) => string;
  className?: string;
};

export default function ApiForm({ path, method = "POST", submitLabel, toBody, onDone, children, successMessage, className }: Props) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [fields, setFields] = useState<Record<string, string>>({});

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setDone(null);
    const res = await apiCall(path, { method, body: toBody(new FormData(e.currentTarget)) });
    setBusy(false);
    if (!res.ok) {
      setError(res.error);
      setFields(res.fields ?? {});
      return;
    }
    setFields({});
    const data = res.data as { message?: string; ok?: boolean };
    if (data && data.ok === false) {
      setError(data.message ?? "Something went wrong.");
      return;
    }
    setDone(successMessage ? successMessage(res.data) : data?.message ?? "Done.");
    onDone?.(res.data);
  }

  return (
    <form onSubmit={submit} noValidate className={className ?? "stack"}>
      {children(fields)}
      <div aria-live="polite">
        {error ? <p className="alert alert-error" role="alert">{error}</p> : null}
        {done ? <p className="alert alert-success">{done}</p> : null}
      </div>
      <button type="submit" className="btn btn-primary" disabled={busy} aria-busy={busy} style={{ alignSelf: "flex-start" }}>
        {busy ? "Please wait…" : submitLabel}
      </button>
    </form>
  );
}
