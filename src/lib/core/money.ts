// Prices are stored as integers in the smallest unit (kobo, pence, cents).
// The guest always pays exactly the listed price: Shadowday's commission is
// taken from the Lead's side, so there are no booking or service fees added at
// checkout (no hidden fees).

export type Currency = "NGN" | "GBP" | "USD";

export const COMMISSION_RATE = 0.2;

export function formatMoney(minor: number, currency: Currency): string {
  if (!Number.isInteger(minor) || minor < 0) throw new Error("Amount must be a non-negative integer in minor units.");
  const symbol = currency === "NGN" ? "₦" : currency === "GBP" ? "£" : "$";
  const major = minor / 100;
  const digits = Number.isInteger(major) ? 0 : 2;
  return `${symbol}${major.toLocaleString("en-NG", { minimumFractionDigits: digits, maximumFractionDigits: 2 })}`;
}

export type PriceBreakdown = {
  guestPays: number;
  bookingFee: 0;
  commission: number;
  leadReceives: number;
};

/** The single source of truth for what each side pays and receives. */
export function priceBreakdown(listPriceMinor: number, commissionRate = COMMISSION_RATE): PriceBreakdown {
  if (!Number.isInteger(listPriceMinor) || listPriceMinor <= 0) throw new Error("Invalid price.");
  const commission = Math.round(listPriceMinor * commissionRate);
  return { guestPays: listPriceMinor, bookingFee: 0, commission, leadReceives: listPriceMinor - commission };
}

/**
 * Refund amount under the published refund policy (keep in sync with
 * src/app/legal/refunds/page.tsx). Guests cancelling an in-person day 72+ hours
 * ahead, or a virtual session 24+ hours ahead, get a full refund; later, credit.
 */
export function refundFor(
  paidMinor: number,
  hoursBeforeStart: number,
  cancelledBy: "guest" | "lead" | "shadowday",
  format: "virtual" | "physical" = "physical",
): { refund: number; credit: number } {
  if (cancelledBy !== "guest") return { refund: paidMinor, credit: 0 };
  if (hoursBeforeStart >= (format === "virtual" ? 24 : 72)) return { refund: paidMinor, credit: 0 };
  return { refund: 0, credit: paidMinor };
}
