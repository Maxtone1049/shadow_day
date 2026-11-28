import { api, ok, ApiError, notFound } from "@/lib/server/http";
import { C } from "@/lib/server/db";
import { listingSchema, listingStatusSchema } from "@/lib/validation";
import { uuidParam } from "@/lib/server/features";
import { assertCanHost, buildListingFields } from "@/lib/server/lead";
import { audit } from "@/lib/server/audit";

// Edit, publish or pause one of your own listings. The slug never changes,
// so links and search results keep working.

export const GET = api({ auth: "required", rate: "read" }, async (ctx) => {
  const l = await (await C.listings()).findOne({ _id: uuidParam(ctx.params.id), leadUserId: ctx.actor!.id });
  if (!l) throw notFound();
  return ok({ listing: l });
});

export const PATCH = api({ auth: "required", rate: "write", requireVerifiedEmail: true }, async (ctx) => {
  const actor = ctx.actor!;
  await assertCanHost(actor);
  const id = uuidParam(ctx.params.id);
  const input = await ctx.body(listingSchema);
  const fields = await buildListingFields(actor.id, input);
  const res = await (await C.listings()).updateOne({ _id: id, leadUserId: actor.id }, { $set: { ...fields, updatedAt: new Date() } });
  if (res.matchedCount === 0) throw notFound();
  await audit({ actorId: actor.id, action: "listing.updated", targetType: "listing", targetId: id });
  return ok({ ok: true });
});

export const POST = api({ auth: "required", rate: "write" }, async (ctx) => {
  const actor = ctx.actor!;
  if (!actor.roles.includes("lead")) throw new ApiError(403, "Your listing goes live when your application is approved.", "not_approved");
  const id = uuidParam(ctx.params.id);
  const { status } = await ctx.body(listingStatusSchema);
  const listings = await C.listings();
  const l = await listings.findOne({ _id: id, leadUserId: actor.id }, { projection: { pausedByAdmin: 1, status: 1 } });
  if (!l) throw notFound();
  if (status === "published" && l.pausedByAdmin) throw new ApiError(403, "This listing was paused by Shadowday. Contact support.", "admin_paused");
  await listings.updateOne({ _id: id }, { $set: { status, updatedAt: new Date() } });
  await audit({ actorId: actor.id, action: `listing.${status}`, targetType: "listing", targetId: id });
  return ok({ ok: true, status });
});
