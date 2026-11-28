import { api, ok, ApiError, notFound } from "@/lib/server/http";
import { C } from "@/lib/server/db";
import { reviewReplySchema } from "@/lib/validation";
import { maskContactDetails } from "@/lib/core/platform";
import { uuidParam } from "@/lib/server/features";
import { audit } from "@/lib/server/audit";

// The Lead can reply publicly to a review once. They can't edit or remove it.
export const POST = api({ auth: "required", rate: "write" }, async (ctx) => {
  const actor = ctx.actor!;
  const id = uuidParam(ctx.params.id);
  const { reply } = await ctx.body(reviewReplySchema);
  const res = await (await C.reviews()).updateOne(
    { _id: id, leadUserId: actor.id, leadReply: null },
    { $set: { leadReply: maskContactDetails(reply).text } },
  );
  if (res.matchedCount === 0) {
    const exists = await (await C.reviews()).findOne({ _id: id, leadUserId: actor.id }, { projection: { _id: 1 } });
    if (!exists) throw notFound();
    throw new ApiError(409, "You've already replied to this review.", "duplicate");
  }
  await audit({ actorId: actor.id, action: "review.replied", targetType: "review", targetId: id });
  return ok({ ok: true });
});
