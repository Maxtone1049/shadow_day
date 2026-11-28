import "server-only";
import { C } from "./db";
import { hybridUnlock } from "@/lib/core/formats";

/**
 * The guest's held virtual session with this Lead that unlocks an in-person
 * day (guest rated it 4+, Lead would host again), or null.
 */
export async function hybridUnlockFor(guestUserId: string, leadUserId: string): Promise<string | null> {
  const virtual = await (await C.bookings())
    .find({ guestUserId, leadUserId, format: "virtual", status: { $in: ["checked_in", "completed"] } }, { projection: { status: 1, leadWouldHostAgain: 1 } })
    .sort({ startsAt: -1 })
    .limit(20)
    .toArray();
  if (!virtual.length) return null;
  const reviews = await (await C.reviews()).find({ bookingId: { $in: virtual.map((v) => v._id) } }, { projection: { bookingId: 1, rating: 1 } }).toArray();
  const rating = new Map(reviews.map((r) => [r.bookingId, r.rating]));
  return hybridUnlock(virtual.map((v) => ({ _id: v._id, status: v.status, guestRating: rating.get(v._id) ?? null, leadWouldHostAgain: v.leadWouldHostAgain })));
}
