// Day formats: virtual (a video session) and physical (in person). Pure rules:
// no I/O, unit-tested in tests/platform.test.ts.

import type { DayFormat, VenueType } from "./eligibility";

export const DAY_FORMATS: readonly DayFormat[] = ["virtual", "physical"];

/** Virtual sessions: ₦2,000 minimum, 60 to 120 minutes. */
export const VIRTUAL_MIN_PRICE_MINOR = 200_000;
export const VIRTUAL_MIN_MINUTES = 60;
export const VIRTUAL_MAX_MINUTES = 120;
/** In-person days run 6 hours from the 9:00 start. */
export const PHYSICAL_MINUTES = 6 * 60;

export const VENUE_LABEL: Record<VenueType, string> = {
  office_with_reception: "Office with a reception",
  shared_workspace: "Shared workspace",
  studio_or_workshop: "Studio or workshop",
  outdoor_site: "Outdoor or site work",
};

export const FORMAT_LABEL: Record<DayFormat, string> = { virtual: "Virtual", physical: "In person" };

export type ListingFormats = {
  formats?: DayFormat[] | null;
  priceMinor: number;
  virtualPriceMinor?: number | null;
  virtualMinutes?: number | null;
};

/** Listings created before formats existed are in-person only. */
export function formatsOf(l: { formats?: DayFormat[] | null }): DayFormat[] {
  const f = (l.formats ?? []).filter((x) => DAY_FORMATS.includes(x));
  return f.length ? [...new Set(f)] : ["physical"];
}

export function offers(l: { formats?: DayFormat[] | null }, format: DayFormat): boolean {
  return formatsOf(l).includes(format);
}

/** Price for the chosen format (null if the listing doesn't offer it). Still no booking fees. */
export function priceFor(l: ListingFormats, format: DayFormat): number | null {
  if (!offers(l, format)) return null;
  if (format === "physical") return l.priceMinor;
  return l.virtualPriceMinor && l.virtualPriceMinor >= VIRTUAL_MIN_PRICE_MINOR ? l.virtualPriceMinor : null;
}

export function minutesFor(l: ListingFormats, format: DayFormat): number {
  if (format === "physical") return PHYSICAL_MINUTES;
  const m = l.virtualMinutes ?? VIRTUAL_MIN_MINUTES;
  return Math.min(VIRTUAL_MAX_MINUTES, Math.max(VIRTUAL_MIN_MINUTES, m));
}

/** Free date changes and full refunds: 72 hours before an in-person day, 24 before a virtual one. */
export function changeWindowHours(format: DayFormat): number {
  return format === "virtual" ? 24 : 72;
}

/** Virtual sessions start on the hour or half hour, between 8:00 and 19:00 Lagos time. */
export function validVirtualStart(startsAt: Date): boolean {
  const lagos = new Date(startsAt.getTime() + 3_600_000);
  const h = lagos.getUTCHours();
  const m = lagos.getUTCMinutes();
  return lagos.getUTCSeconds() === 0 && (m === 0 || m === 30) && h >= 8 && h <= 19;
}

/** Two bookings for the same Lead clash if their times overlap. */
export function overlaps(a: { startsAt: Date; endsAt: Date }, b: { startsAt: Date; endsAt: Date }): boolean {
  return a.startsAt.getTime() < b.endsAt.getTime() && b.startsAt.getTime() < a.endsAt.getTime();
}

/**
 * Hybrid: an in-person day with a Lead is unlocked by a virtual session with
 * the same Lead that took place, where the guest rated it 4 or 5 and the Lead
 * said they'd host the guest again. Returns that virtual booking's id.
 */
export function hybridUnlock(virtualDays: { _id: string; status: string; guestRating: number | null; leadWouldHostAgain: boolean | null | undefined }[]): string | null {
  const ok = virtualDays.find((d) => ["checked_in", "completed"].includes(d.status) && (d.guestRating ?? 0) >= 4 && d.leadWouldHostAgain === true);
  return ok?._id ?? null;
}
