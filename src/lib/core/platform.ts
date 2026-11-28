// Pure business rules for messaging, reviews, disputes, payouts and admin roles.
// No I/O and no Node-only imports, so they're unit-tested and safe anywhere.

const HIDDEN = "[hidden by Shadowday]";

/**
 * Masks contact details in messages so guests (including under 18s) and Leads
 * keep talking inside Shadowday: email addresses, phone numbers, links and
 * social handles are replaced. Returns whether anything was masked.
 */
export function maskContactDetails(input: string): { text: string; masked: boolean } {
  let text = input;
  const rules: RegExp[] = [
    /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, // email
    /\b(?:https?:\/\/|www\.)\S+/gi, // links
    /\b[a-z0-9-]+\.(?:com|ng|net|org|io|co|me|app|link|ly)(?:\/\S*)?\b/gi, // bare domains
    /(?:\+?\d[\s().-]*){7,}/g, // phone numbers: 7+ digits with separators
    /(?:^|\s)@[A-Za-z0-9_.]{3,30}\b/g, // @handles
    /\b(?:whats\s?app|telegram|snap(?:chat)?|insta(?:gram)?|tiktok|ig)\s*[:\-]?\s*\S+/gi, // "whatsapp 0803..." / "ig: name"
  ];
  let masked = false;
  for (const r of rules) {
    text = text.replace(r, (m) => {
      masked = true;
      return (m.startsWith(" ") ? " " : "") + HIDDEN;
    });
  }
  return { text, masked };
}

export type BookingLike = {
  status: string;
  endsAt: Date;
  payoutId?: string | null;
  disputeOpen?: boolean;
};

const DAY = 86_400_000;

/** Guests can review once the day has ended, for 30 days, if they checked in. */
export function canReview(b: BookingLike, now: number): boolean {
  if (!["checked_in", "completed"].includes(b.status)) return false;
  const end = b.endsAt.getTime();
  return now >= end && now <= end + 30 * DAY;
}

/** Problems with a day can be reported up to 7 days after it ends (Refund Policy). */
export function canDispute(b: BookingLike, now: number): boolean {
  if (!["checked_in", "completed", "no_show"].includes(b.status)) return false;
  const end = b.endsAt.getTime();
  return now >= end - 6 * 3_600_000 && now <= end + 7 * DAY;
}

/**
 * A Lead is paid for a day once it's done and the 7-day dispute window has
 * passed without an open dispute. Days already in a payout are never paid twice.
 */
export function payoutEligible(b: BookingLike, now: number): boolean {
  if (b.payoutId) return false;
  if (b.disputeOpen) return false;
  if (!["checked_in", "completed"].includes(b.status)) return false;
  return now > b.endsAt.getTime() + 7 * DAY;
}

/** Groups eligible bookings into one payout per Lead and currency. */
export function groupPayouts<T extends { _id: string; leadUserId: string; leadReceivesMinor: number; currency: string }>(rows: T[]) {
  const map = new Map<string, { leadUserId: string; currency: string; amountMinor: number; bookingIds: string[] }>();
  for (const r of rows) {
    const key = `${r.leadUserId}:${r.currency}`;
    const g = map.get(key) ?? { leadUserId: r.leadUserId, currency: r.currency, amountMinor: 0, bookingIds: [] };
    g.amountMinor += r.leadReceivesMinor;
    g.bookingIds.push(r._id);
    map.set(key, g);
  }
  return [...map.values()].filter((g) => g.amountMinor > 0);
}

/** Calendar date key (YYYY-MM-DD) for an instant, in Lagos time (UTC+1, no DST). */
export function lagosDateKey(d: Date): string {
  return new Date(d.getTime() + 3_600_000).toISOString().slice(0, 10);
}

export function isDateKey(s: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

/** New rating totals after adding (+1) or hiding (-1) a review. Never goes negative. */
export function applyRating(sum: number, count: number, rating: number, direction: 1 | -1) {
  const nextCount = Math.max(0, count + direction);
  const nextSum = nextCount === 0 ? 0 : Math.max(0, sum + direction * rating);
  return { ratingSum: nextSum, ratingCount: nextCount };
}

export const ADMIN_ROLES = ["admin_support", "admin_safety", "admin_finance", "admin_content", "admin_ops", "super_admin"] as const;

/**
 * Admin role changes: only super admins change roles; nobody changes their
 * own roles; the last super admin can't be removed.
 */
export function roleChangeAllowed(input: {
  actorId: string;
  actorRoles: string[];
  targetId: string;
  nextAdminRoles: string[];
  targetIsSuperAdmin: boolean;
  superAdminCount: number;
}): { ok: true } | { ok: false; reason: string } {
  if (!input.actorRoles.includes("super_admin")) return { ok: false, reason: "Only a super admin can change admin roles." };
  if (input.actorId === input.targetId) return { ok: false, reason: "You can't change your own roles." };
  if (!input.nextAdminRoles.every((r) => (ADMIN_ROLES as readonly string[]).includes(r))) return { ok: false, reason: "Unknown role." };
  if (input.targetIsSuperAdmin && !input.nextAdminRoles.includes("super_admin") && input.superAdminCount <= 1) {
    return { ok: false, reason: "There must always be at least one super admin." };
  }
  return { ok: true };
}

/** Four-eyes rule: the person approving a payout can't be the person who created it. */
export function canApprovePayout(createdBy: string, approverId: string): boolean {
  return createdBy !== approverId;
}

/** Strips characters that could break CSV/spreadsheet exports (formula injection). */
export function csvCell(v: unknown): string {
  let s = v === null || v === undefined ? "" : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
}
