import { randomUUID } from "node:crypto";
import { api, ok, ApiError, forbidden } from "@/lib/server/http";
import { C } from "@/lib/server/db";
import { reviewSchema } from "@/lib/validation";
import { canReview, maskContactDetails } from "@/lib/core/platform";
import { bookingForActor, uuidParam, nudge } from "@/lib/server/features";
import { audit } from "@/lib/server/audit";

// Only the guest who checked in can review, once, after the day ends. Reviews
// can't be written, bought or edited by anyone else (Terms §6). The listing's
// rating totals are updated atomically.

export const GET = api({ auth: "required", rate: "read" }, async (ctx) => {
  const actor = ctx.actor!;
  const { b, side } = await bookingForActor(actor, uuidParam(ctx.params.id));
  const review = await (await C.reviews()).findOne({ bookingId: b._id });
  return ok({
    canReview: side === "guest" && !review && canReview(b, Date.now()),
    review: review ? { _id: review._id, rating: review.rating, text: review.text, leadReply: review.leadReply, careerFit: side === "guest" ? review.careerFit : undefined, hidden: !!review.hiddenAt } : null,
  });
});

export const POST = api({ auth: "required", rate: "write", requireVerifiedEmail: true }, async (ctx) => {
  const actor = ctx.actor!;
  const { b, side } = await bookingForActor(actor, uuidParam(ctx.params.id));
  if (side !== "guest" || !b.guestUserId) throw forbidden();
  if (!canReview(b, Date.now())) throw new ApiError(409, "You can review a day after it ends, for up to 30 days.", "not_reviewable");
  const input = await ctx.body(reviewSchema);
  const user = await (await C.users()).findOne({ _id: actor.id }, { projection: { firstName: 1 } });
  const reviews = await C.reviews();
  const id = randomUUID();
  try {
    await reviews.insertOne({
      _id: id,
      bookingId: b._id,
      listingId: b.listingId,
      leadUserId: b.leadUserId,
      guestUserId: b.guestUserId,
      guestFirstName: user?.firstName ?? "Guest",
      rating: input.rating,
      careerFit: input.careerFit,
      text: maskContactDetails(input.text).text,
      leadReply: null,
      hiddenAt: null,
      createdAt: new Date(),
    });
  } catch {
    throw new ApiError(409, "You've already reviewed this day.", "duplicate");
  }
  await (await C.listings()).updateOne({ _id: b.listingId }, { $inc: { ratingSum: input.rating, ratingCount: 1 } });
  await (await C.bookings()).updateOne({ _id: b._id }, { $set: { status: "completed", reviewed: true, updatedAt: new Date() } });
  await audit({ actorId: actor.id, action: "review.created", targetType: "review", targetId: id, meta: { rating: input.rating } });
  await nudge(b.leadUserId, `review:${b._id}`, "You have a new review", "A guest reviewed their shadow day with you. You can reply once.", `/lead/bookings/${b._id}`);
  return ok({ ok: true, reviewId: id }, 201);
});
