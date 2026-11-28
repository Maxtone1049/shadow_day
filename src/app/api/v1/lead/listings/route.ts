import { randomUUID } from "node:crypto";
import { api, ok, ApiError } from "@/lib/server/http";
import { C, type ListingDoc } from "@/lib/server/db";
import { listingSchema } from "@/lib/validation";
import { listingSlug } from "@/lib/core/slug";
import { assertCanHost, buildListingFields } from "@/lib/server/lead";
import { audit } from "@/lib/server/audit";

// A Lead's own listings. Applicants can prepare one listing, which stays
// "pending" (not public) until their application is approved.

export const GET = api({ auth: "required", rate: "read" }, async (ctx) => {
  const rows = await (await C.listings()).find({ leadUserId: ctx.actor!.id }).sort({ updatedAt: -1 }).limit(20).toArray();
  return ok({ items: rows });
});

export const POST = api({ auth: "required", rate: "write", requireVerifiedEmail: true }, async (ctx) => {
  const actor = ctx.actor!;
  const host = await assertCanHost(actor);
  const listings = await C.listings();
  const count = await listings.countDocuments({ leadUserId: actor.id, status: { $ne: "draft" } });
  if (count >= (host.approved ? 5 : 1)) throw new ApiError(409, host.approved ? "You can have up to 5 listings." : "Applicants can prepare one listing.", "limit");
  const input = await ctx.body(listingSchema);
  const fields = await buildListingFields(actor.id, input);
  const id = randomUUID();
  const now = new Date();
  const doc: ListingDoc = {
    _id: id,
    slug: listingSlug(input.career, input.area, id),
    leadUserId: actor.id,
    ...fields,
    currency: "NGN",
    acceptsTeens: host.teensApproved,
    status: host.approved ? "published" : "pending",
    ratingSum: 0,
    ratingCount: 0,
    createdAt: now,
    updatedAt: now,
  };
  await listings.insertOne(doc);
  await audit({ actorId: actor.id, action: "listing.created", targetType: "listing", targetId: id });
  return ok({ ok: true, listingId: id, status: doc.status }, 201);
});
