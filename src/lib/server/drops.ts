import "server-only";
import { C, type ListingDoc } from "./db";
import { PUBLIC_LISTING_FIELDS } from "./repo";

/** The Shadow Drop running now, with its published listings (or null). */
export async function currentDrop() {
  const now = new Date();
  const drop = await (await C.drops()).findOne({ startsAt: { $lte: now }, endsAt: { $gt: now } }, { sort: { startsAt: -1 } });
  if (!drop) return null;
  const listings = (await (await C.listings()).find({ _id: { $in: drop.listingIds }, status: "published" }, { projection: PUBLIC_LISTING_FIELDS }).toArray()) as ListingDoc[];
  return { _id: drop._id, title: drop.title, description: drop.description, endsAt: drop.endsAt, listings };
}
