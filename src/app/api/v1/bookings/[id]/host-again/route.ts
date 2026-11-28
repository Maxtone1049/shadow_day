import { z } from "zod";
import { api, ok, forbidden, ApiError } from "@/lib/server/http";
import { C } from "@/lib/server/db";
import { bookingForActor, uuidParam } from "@/lib/server/features";
import { canReview } from "@/lib/core/platform";
import { audit } from "@/lib/server/audit";

const schema = z.object({ wouldHostAgain: z.boolean() });

// The Lead's side of the hybrid unlock: after a day or session they hosted,
// would they host this guest again? Private: the guest never sees the answer.
export const POST = api({ auth: "required", rate: "write" }, async (ctx) => {
  const actor = ctx.actor!;
  const { b, side } = await bookingForActor(actor, uuidParam(ctx.params.id));
  if (side !== "lead") throw forbidden();
  if (!canReview(b, Date.now())) throw new ApiError(400, "You can answer after a day you hosted, for 30 days.", "not_yet");
  const { wouldHostAgain } = await ctx.body(schema);
  await (await C.bookings()).updateOne({ _id: b._id, leadUserId: actor.id }, { $set: { leadWouldHostAgain: wouldHostAgain, updatedAt: new Date() } });
  await audit({ actorId: actor.id, action: "booking.lead_would_host_again", targetType: "booking", targetId: b._id, meta: { wouldHostAgain } });
  return ok({ ok: true });
});
