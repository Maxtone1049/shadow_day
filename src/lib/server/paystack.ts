import "server-only";
import { env } from "./env";
import { ApiError } from "./http";

/** Payments are off until a Paystack key is set (allowed on staging only). */
function secretKey(): string {
  const k = env().PAYSTACK_SECRET_KEY;
  if (!k) throw new ApiError(503, "Payments aren't switched on yet. Please try again later.", "payments_off");
  return k;
}

// Payments run through Paystack. The secret key never leaves the server, and a
// booking is only marked paid after the server verifies the transaction with
// Paystack directly (never on the word of the browser or the app).

type InitResult = { authorizationUrl: string; reference: string };

export async function initializePayment(input: {
  email: string;
  amountMinor: number;
  currency: "NGN" | "GBP" | "USD";
  reference: string;
  callbackUrl: string;
  bookingId: string;
}): Promise<InitResult> {
  const res = await fetch("https://api.paystack.co/transaction/initialize", {
    method: "POST",
    headers: { Authorization: `Bearer ${secretKey()}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      email: input.email,
      amount: input.amountMinor,
      currency: input.currency,
      reference: input.reference,
      callback_url: input.callbackUrl,
      metadata: { bookingId: input.bookingId },
      channels: ["card", "bank_transfer", "ussd", "bank"],
    }),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok || !data?.status) throw new Error(`Paystack initialize failed with status ${res.status}`);
  return { authorizationUrl: data.data.authorization_url, reference: data.data.reference };
}

export async function verifyPayment(reference: string): Promise<{ paid: boolean; amountMinor: number; currency: string }> {
  if (!/^[A-Za-z0-9_-]{6,64}$/.test(reference)) return { paid: false, amountMinor: 0, currency: "" };
  const res = await fetch(`https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`, {
    headers: { Authorization: `Bearer ${secretKey()}` },
  });
  const data = await res.json().catch(() => null);
  if (!res.ok || !data?.status) return { paid: false, amountMinor: 0, currency: "" };
  return { paid: data.data.status === "success", amountMinor: Number(data.data.amount), currency: String(data.data.currency) };
}

/** Full or partial refund of a verified transaction. Returns false if Paystack refused it. */
export async function refundPayment(reference: string, amountMinor: number): Promise<boolean> {
  if (!/^[A-Za-z0-9_-]{6,64}$/.test(reference) || !Number.isInteger(amountMinor) || amountMinor <= 0) return false;
  const res = await fetch("https://api.paystack.co/refund", {
    method: "POST",
    headers: { Authorization: `Bearer ${secretKey()}`, "Content-Type": "application/json" },
    body: JSON.stringify({ transaction: reference, amount: amountMinor }),
  });
  const data = await res.json().catch(() => null);
  return res.ok && !!data?.status;
}

// ---- Lead payouts (Paystack Transfers) ----

async function paystack(path: string, init?: { method?: string; body?: unknown }) {
  const res = await fetch(`https://api.paystack.co${path}`, {
    method: init?.method ?? "GET",
    headers: { Authorization: `Bearer ${secretKey()}`, ...(init?.body ? { "Content-Type": "application/json" } : {}) },
    body: init?.body ? JSON.stringify(init.body) : undefined,
  });
  const data = await res.json().catch(() => null);
  return { ok: res.ok && !!data?.status, data: data?.data, message: typeof data?.message === "string" ? data.message : "" };
}

let bankCache: { at: number; banks: { code: string; name: string }[] } | null = null;
export async function listBanks(): Promise<{ code: string; name: string }[]> {
  if (bankCache && Date.now() - bankCache.at < 24 * 3_600_000) return bankCache.banks;
  const r = await paystack("/bank?country=nigeria&perPage=200");
  if (!r.ok || !Array.isArray(r.data)) return bankCache?.banks ?? [];
  const banks = (r.data as { code: string; name: string; active?: boolean }[])
    .filter((b) => b.active !== false)
    .map((b) => ({ code: String(b.code), name: String(b.name) }));
  bankCache = { at: Date.now(), banks };
  return banks;
}

export async function resolveAccount(accountNumber: string, bankCode: string): Promise<{ accountName: string } | null> {
  if (!/^\d{10}$/.test(accountNumber) || !/^[0-9A-Za-z]{3,10}$/.test(bankCode)) return null;
  const r = await paystack(`/bank/resolve?account_number=${accountNumber}&bank_code=${encodeURIComponent(bankCode)}`);
  return r.ok && r.data?.account_name ? { accountName: String(r.data.account_name) } : null;
}

export async function createRecipient(input: { name: string; accountNumber: string; bankCode: string }): Promise<string | null> {
  const r = await paystack("/transferrecipient", {
    method: "POST",
    body: { type: "nuban", name: input.name, account_number: input.accountNumber, bank_code: input.bankCode, currency: "NGN" },
  });
  return r.ok && r.data?.recipient_code ? String(r.data.recipient_code) : null;
}

export async function initiateTransfer(input: { amountMinor: number; recipientCode: string; reference: string; reason: string }): Promise<{ ok: boolean; message: string }> {
  const r = await paystack("/transfer", {
    method: "POST",
    body: { source: "balance", amount: input.amountMinor, recipient: input.recipientCode, reference: input.reference, reason: input.reason.slice(0, 100), currency: "NGN" },
  });
  return { ok: r.ok, message: r.message };
}

export async function verifyTransfer(reference: string): Promise<{ status: string; amountMinor: number } | null> {
  if (!/^[a-z0-9_-]{16,50}$/.test(reference)) return null;
  const r = await paystack(`/transfer/verify/${encodeURIComponent(reference)}`);
  return r.ok && r.data ? { status: String(r.data.status), amountMinor: Number(r.data.amount) } : null;
}
