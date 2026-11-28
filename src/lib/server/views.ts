import "server-only";
import { C, type BookingDoc } from "./db";

// Read helpers for server-rendered pages. They always start from data that was
// already loaded through a scoped repository, so they never widen access.

export async function listingTitles(bookings: Pick<BookingDoc, "listingId">[]): Promise<Map<string, { title: string; area: string; city: string }>> {
  const ids = [...new Set(bookings.map((b) => b.listingId))];
  if (ids.length === 0) return new Map();
  const rows = await (await C.listings()).find({ _id: { $in: ids } }, { projection: { title: 1, area: 1, city: 1 } }).toArray();
  return new Map(rows.map((r) => [r._id, { title: r.title, area: r.area, city: r.city }]));
}

export const STATUS_LABEL: Record<BookingDoc["status"], string> = {
  pending_payment: "Waiting for payment",
  pending_consent: "Waiting for guardian approval",
  confirmed: "Confirmed",
  checked_in: "Checked in",
  completed: "Completed",
  cancelled: "Cancelled",
  no_show: "Missed",
};

export function formatDay(d: Date): string {
  return new Intl.DateTimeFormat("en-NG", { weekday: "short", day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", timeZone: "Africa/Lagos" }).format(d);
}
