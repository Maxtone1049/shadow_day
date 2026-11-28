import "server-only";
import type { Filter } from "mongodb";
import { C, type BookingDoc, type ListingDoc, type UserDoc } from "./db";
import { forbidden, notFound } from "./http";
import { bookingScope, bookingWriteScope, userScope, privateFieldsProjection, type Actor } from "@/lib/core/rbac";

// The only way application code reads or changes protected records.
// Each function merges the caller's access scope into the query, so even a bug
// in a route handler cannot return someone else's booking or profile.

function scoped<T>(scope: Record<string, unknown> | null, filter: Filter<T>): Filter<T> {
  if (scope === null) throw forbidden();
  return Object.keys(scope).length === 0 ? filter : ({ $and: [scope, filter] } as Filter<T>);
}

export const bookingsRepo = {
  async list(actor: Actor, filter: Filter<BookingDoc> = {}, limit = 50) {
    const c = await C.bookings();
    return c
      .find(scoped(bookingScope(actor), filter), { projection: { checkInCodeHash: 0, checkInCodeEnc: 0 } })
      .sort({ startsAt: -1 })
      .limit(Math.min(limit, 100))
      .toArray();
  },
  async get(actor: Actor, id: string) {
    const c = await C.bookings();
    const b = await c.findOne(scoped(bookingScope(actor), { _id: id }), { projection: { checkInCodeHash: 0 } });
    if (!b) throw notFound();
    return b;
  },
  async update(actor: Actor, id: string, set: Partial<BookingDoc>, extra: Filter<BookingDoc> = {}) {
    const c = await C.bookings();
    const res = await c.findOneAndUpdate(
      scoped(bookingWriteScope(actor), { _id: id, ...extra } as Filter<BookingDoc>),
      { $set: { ...set, updatedAt: new Date() } },
      { returnDocument: "after", projection: { checkInCodeHash: 0, checkInCodeEnc: 0 } },
    );
    if (!res) throw notFound();
    return res;
  },
};

export const usersRepo = {
  async get(actor: Actor, id: string) {
    const c = await C.users();
    const u = await c.findOne(scoped(userScope(actor), { _id: id }) as Filter<UserDoc>, { projection: privateFieldsProjection() });
    if (!u) throw notFound();
    return u;
  },
};

/** Fields of a listing that are safe to show to anyone. */
export const PUBLIC_LISTING_FIELDS = {
  _id: 1, slug: 1, title: 1, career: 1, area: 1, city: 1, summary: 1, timeline: 1, task: 1,
  priceMinor: 1, currency: 1, acceptsTeens: 1, maxGuests: 1, photo: 1, ratingSum: 1, ratingCount: 1, updatedAt: 1, unavailableDates: 1,
  // Needed by the booking rules (canBook) as well as the listing page.
  formats: 1, virtualPriceMinor: 1, virtualMinutes: 1, venueType: 1, inPersonAfterVirtual: 1,
} as const;

export const listingsRepo = {
  async publicBySlug(slug: string) {
    const c = await C.listings();
    return c.findOne({ slug, status: "published" }, { projection: PUBLIC_LISTING_FIELDS }) as Promise<ListingDoc | null>;
  },
  async publicById(id: string) {
    const c = await C.listings();
    return c.findOne({ _id: id, status: "published" }, { projection: { ...PUBLIC_LISTING_FIELDS, leadUserId: 1 } }) as Promise<ListingDoc | null>;
  },
  async search(q: { text?: string; city?: string; teens?: boolean; format?: "virtual" | "physical"; page: number }) {
    const c = await C.listings();
    const filter: Filter<ListingDoc> = { status: "published" };
    // Listings without formats are in person only.
    if (q.format === "virtual") filter.formats = "virtual";
    if (q.format === "physical") filter.$and = [{ $or: [{ formats: "physical" }, { formats: { $exists: false } }] }];
    if (q.city) filter.city = q.city;
    if (q.teens) filter.acceptsTeens = true;
    if (q.text) {
      // Escape user text so it is matched literally, never as a regex pattern.
      const safe = q.text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      filter.$or = [{ career: { $regex: safe, $options: "i" } }, { title: { $regex: safe, $options: "i" } }];
    }
    const pageSize = 20;
    return c
      .find(filter, { projection: PUBLIC_LISTING_FIELDS })
      .sort({ updatedAt: -1 })
      .skip((q.page - 1) * pageSize)
      .limit(pageSize)
      .toArray() as Promise<ListingDoc[]>;
  },
};

export function assertSameUser(actor: Actor, userId: string) {
  if (actor.id !== userId) throw forbidden();
}
