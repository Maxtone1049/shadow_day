"use client";

// Browser calls to our own API. The session lives in an httpOnly cookie that
// JavaScript can't read, so nothing sensitive is ever kept in localStorage or
// sessionStorage. Requests are same-origin only.

export type ApiResult<T> = { ok: true; data: T } | { ok: false; status: number; error: string; code?: string; fields?: Record<string, string> };

export async function apiCall<T = unknown>(path: string, init: { method?: string; body?: unknown } = {}): Promise<ApiResult<T>> {
  try {
    const res = await fetch(`/api/v1${path}`, {
      method: init.method ?? (init.body === undefined ? "GET" : "POST"),
      credentials: "same-origin",
      headers: init.body === undefined ? undefined : { "Content-Type": "application/json" },
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
      cache: "no-store",
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return { ok: false, status: res.status, error: data.error ?? "Something went wrong.", code: data.code, fields: data.fields };
    return { ok: true, data: data as T };
  } catch {
    return { ok: false, status: 0, error: "You seem to be offline. Check your connection and try again." };
  }
}

/** Uploads a file (ID document, proof of work or listing photo) to our private storage. */
export async function uploadFile(file: File, purpose: "listingPhoto" | "leadIdDocument" | "proofOfWork"): Promise<ApiResult<{ uploadId: string }>> {
  if (file.size > 10 * 1024 * 1024) return { ok: false, status: 413, error: "That file is larger than 10 MB." };
  const form = new FormData();
  form.append("purpose", purpose);
  form.append("file", file);
  try {
    const res = await fetch("/api/v1/uploads", { method: "POST", body: form, credentials: "same-origin", cache: "no-store" });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return { ok: false, status: res.status, error: data.error ?? "Upload failed." };
    return { ok: true, data };
  } catch {
    return { ok: false, status: 0, error: "Upload failed. Check your connection." };
  }
}
