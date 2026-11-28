import { changeWindowHours, validVirtualStart } from "@/lib/core/formats";
import { z } from "zod";
import { api, ok, notFound, badRequest, forbidden } from "@/lib/server/http";
import { bookingsRepo } from "@/lib/server/repo";
import { bookingChangeSchema } from "@/lib/validation";
import { cancelBooking } from "@/lib/server/cancellation";
import type { BookingDoc } from "@/lib/server/db";
import { unseal } from "@/lib/server/crypto";
import { audit } from "@/lib/server/audit";

function bookingId(raw: string | undefined): string {
  const p = z.string().uuid().safeParse(raw);
  if (!p.success) throw notFound();
  return p.data;
}

export const GET = api({ auth: "required", rate: "read" }, async (ctx) => {
  const actor = ctx.actor!;
  const b = await bookingsRepo.get(actor, bookingId(ctx.params.id));
  // Only the guest (or their guardian) sees the check-in code, and only once paid.
  const isGuestSide = b.guestUserId === actor.id || b.guardianUserId === actor.id;
  const showCode = isGuestSide && ["confirmed", "checked_in"].includes(b.status);
  const { checkInCodeEnc, ...rest } = b as typeof b & { checkInCodeEnc?: string };
  return ok({ booking: { ...rest, checkInCode: showCode && checkInCodeEnc ? unseal(checkInCodeEnc) : null } });
});

export const PATCH = api({ auth: "required", rate: "write" }, async (ctx) => {
  const actor = ctx.actor!;
  const id = bookingId(ctx.params.id);
  const change = await ctx.body(bookingChangeSchema);
  const current = await bookingsRepo.get(actor, id);
  if (!["pending_payment", "pending_consent", "confirmed"].includes(current.status)) throw badRequest("This booking can no longer be changed.");
  const hoursBefore = (current.startsAt.getTime() - Date.now()) / 3_600_000;

  if (change.action === "cancel") {
    const by = current.leadUserId === actor.id ? "lead" : current.guestUserId === actor.id || current.guardianUserId === actor.id ? "guest" : null;
    if (!by) throw forbidden();
    // Write access is checked with the scoped repository before anything changes.
    const writable = await bookingsRepo.update(actor, id, {}, { status: current.status });
    const outcome = await cancelBooking({ ...current, ...writable } as BookingDoc, by, actor.id, change.reason ?? null);
    if (!outcome) throw badRequest("This booking can no longer be changed.");
    return ok({ booking: { ...writable, status: "cancelled" }, refundMinor: outcome.refund, creditMinor: outcome.credit });
  }

  const format = current.format ?? "physical";
  const window = changeWindowHours(format);
  if (hoursBefore < window) throw badRequest(`Dates can be changed free of charge up to ${window} hours before.`);
  const startsAt = new Date(change.startsAt);
  if (startsAt.getTime() < Date.now() + 24 * 3_600_000) throw badRequest("Choose a date at least 24 hours away.");
  if (format === "virtual" && !validVirtualStart(startsAt)) throw badRequest("Virtual sessions start on the hour or half hour, between 8:00 and 19:00.");
  // Keep the booking's own length (6 hours in person, the session length online).
  const length = current.endsAt.getTime() - current.startsAt.getTime();
  const updated = await bookingsRepo.update(actor, id, { startsAt, endsAt: new Date(startsAt.getTime() + length) });
  await audit({ actorId: actor.id, action: "booking.rescheduled", targetType: "booking", targetId: id });
  return ok({ booking: updated });
});
