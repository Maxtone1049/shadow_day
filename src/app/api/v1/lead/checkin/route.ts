import { api, ok, ApiError, forbidden } from "@/lib/server/http";
import { C } from "@/lib/server/db";
import { checkInSchema } from "@/lib/validation";
import { lookupIndex } from "@/lib/server/crypto";
import { safeEqual } from "@/lib/core/tokens";
import { checkRate } from "@/lib/core/ratelimit";
import { rateStore } from "@/lib/server/ratelimit-store";
import { audit } from "@/lib/server/audit";

// The Lead types the guest's 4-digit code to start the day (and the day insurance).
export const POST = api({ auth: "required", rate: "write" }, async (ctx) => {
  const actor = ctx.actor!;
  if (!actor.roles.includes("lead")) throw forbidden();
  const input = await ctx.body(checkInSchema);

  // Only 5 tries per booking, so the 4-digit code can't be guessed.
  const tries = await checkRate(rateStore, `checkin:${input.bookingId}`, { limit: 5, windowMs: 60 * 60_000 });
  if (!tries.allowed) throw new ApiError(429, "Too many wrong codes. Call Shadowday support.", "rate_limited");

  const bookings = await C.bookings();
  // Scoped to bookings this Lead hosts.
  const booking = await bookings.findOne({ _id: input.bookingId, leadUserId: actor.id });
  if (!booking) throw new ApiError(404, "Booking not found.", "not_found");
  if (booking.status !== "confirmed") throw new ApiError(409, "This booking isn't ready for check-in.", "not_confirmed");
  const startsIn = booking.startsAt.getTime() - Date.now();
  if (startsIn > 2 * 3_600_000 || startsIn < -6 * 3_600_000) throw new ApiError(409, "Check-in opens 2 hours before the start time.", "too_early");

  if (!safeEqual(booking.checkInCodeHash, lookupIndex(`${booking._id}:${input.code}`))) {
    throw new ApiError(400, "That code isn't right. Ask your Shadow to check their ticket.", "code_wrong");
  }
  const now = new Date();
  await bookings.updateOne({ _id: booking._id, status: "confirmed" }, { $set: { status: "checked_in", updatedAt: now } });
  await audit({ actorId: actor.id, action: "booking.checked_in", targetType: "booking", targetId: booking._id });
  return ok({ ok: true, checkedInAt: now.toISOString() });
});
