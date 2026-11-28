import "server-only";
import { C } from "./db";

export async function publicReviews(listingId: string, page = 1) {
  const rows = await (await C.reviews())
    .find({ listingId, hiddenAt: null }, { projection: { careerFit: 0, guestUserId: 0 } })
    .sort({ createdAt: -1 })
    .skip((page - 1) * 10)
    .limit(10)
    .toArray();
  return rows.map((r) => ({ _id: r._id, guestFirstName: r.guestFirstName, rating: r.rating, text: r.text, leadReply: r.leadReply, createdAt: r.createdAt }));
}
