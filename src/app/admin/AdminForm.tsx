"use client";

import { useRouter } from "next/navigation";
import ApiForm from "@/components/ApiForm";

// A small declarative form for admin actions. Every action posts JSON to an
// admin API route, which checks the permission again on the server.
export type AdminField = {
  name: string;
  label: string;
  type?: "text" | "textarea" | "number" | "money" | "select" | "checkbox" | "datetime" | "email" | "list";
  options?: { value: string; label: string }[];
  required?: boolean;
  defaultValue?: string | number | boolean;
  hint?: string;
};

export default function AdminForm({
  path, method = "POST", submitLabel, fields = [], extra = {}, confirmText, danger,
}: {
  path: string;
  method?: "POST" | "PUT" | "PATCH";
  submitLabel: string;
  fields?: AdminField[];
  extra?: Record<string, unknown>;
  confirmText?: string;
  danger?: boolean;
}) {
  const router = useRouter();
  const uid = path.replace(/[^a-z0-9]/gi, "").slice(-24);
  return (
    <ApiForm
      path={path}
      method={method}
      submitLabel={submitLabel}
      className={`stack admin-form${danger ? " danger" : ""}`}
      onDone={() => router.refresh()}
      toBody={(f) => {
        const body: Record<string, unknown> = { ...extra };
        for (const fd of fields) {
          const v = f.get(fd.name);
          switch (fd.type) {
            case "number": body[fd.name] = Number(v ?? 0); break;
            case "money": body[fd.name] = Math.round(Number(v ?? 0) * 100); break;
            case "checkbox": body[fd.name] = v === "on"; break;
            case "datetime": body[fd.name] = v ? new Date(`${v}:00+01:00`).toISOString() : ""; break;
            case "list": body[fd.name] = String(v ?? "").split(/[\s,]+/).map((x) => x.trim()).filter(Boolean); break;
            default: body[fd.name] = String(v ?? "");
          }
        }
        return body;
      }}
    >
      {(errors) => (
        <>
          {fields.map((fd) => {
            const id = `af-${uid}-${fd.name}`;
            const err = errors[fd.name];
            if (fd.type === "checkbox") {
              return (
                <label key={fd.name} className="check">
                  <input type="checkbox" name={fd.name} defaultChecked={fd.defaultValue === true} /> <span>{fd.label}</span>
                </label>
              );
            }
            return (
              <div key={fd.name} className="field">
                <label htmlFor={id}>{fd.label}</label>
                {fd.hint ? <span className="hint">{fd.hint}</span> : null}
                {fd.type === "textarea" ? (
                  <textarea id={id} name={fd.name} rows={3} required={fd.required} defaultValue={fd.defaultValue as string | undefined} aria-invalid={err ? true : undefined} />
                ) : fd.type === "select" ? (
                  <select id={id} name={fd.name} required={fd.required} defaultValue={fd.defaultValue as string | undefined} aria-invalid={err ? true : undefined}>
                    {fd.options?.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                  </select>
                ) : (
                  <input
                    id={id}
                    name={fd.name}
                    type={fd.type === "money" || fd.type === "number" ? "number" : fd.type === "datetime" ? "datetime-local" : fd.type === "email" ? "email" : "text"}
                    step={fd.type === "money" ? "0.01" : undefined}
                    required={fd.required}
                    defaultValue={fd.defaultValue as string | number | undefined}
                    aria-invalid={err ? true : undefined}
                  />
                )}
                {err ? <span className="error" role="alert">{err}</span> : null}
              </div>
            );
          })}
          {confirmText ? (
            <label className="check">
              <input type="checkbox" required /> <span>{confirmText}</span>
            </label>
          ) : null}
        </>
      )}
    </ApiForm>
  );
}
