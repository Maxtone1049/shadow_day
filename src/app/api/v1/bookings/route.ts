import { randomUUID, randomInt } from "node:crypto";
import { api, ok, ApiError, badRequest, notEligible } from "@/lib/server/http";
import { C, type BookingDoc } from "@/lib/server/db";
import { bookingsRepo, listingsRepo } from "@/lib/server/repo";
import { bookingCreateSchema } from "@/lib/validation";
import { priceBreakdown } from "@/lib/core/money";
import { randomToken } from "@/lib/core/tokens";
import { seal, lookupIndex } from "@/lib/server/crypto";
import { initializePayment } from "@/lib/server/paystack";
import { env } from "@/lib/server/env";
import { listingTitles } from "@/lib/server/views";
import { getSettings } from "@/lib/server/settings";
import { lagosDateKey } from "@/lib/core/platform";
import { canBook, verificationLevelOf, guardianLevelOf } from "@/lib/core/eligibility";
import { latestApplication } from "@/lib/server/lead";
import { guardianCallDone } from "@/lib/server/guardians";
import { sendGuardianPaymentLink } from "@/lib/server/guardian-pay";
import { priceFor, minutesFor, validVirtualStart, FORMAT_LABEL } from "@/lib/core/formats";
import { hybridUnlockFor } from "@/lib/server/hybrid";

export const GET = api({ auth: "required", rate: "read" }, async (ctx) => {
  const actor = ctx.actor!;
  const rows = await bookingsRepo.list(actor);
  const titles = await listingTitles(rows);
  // Each item says which side of the booking this person is on, so apps can
  // show a guest ticket or a Lead check-in. Check-in codes are never listed.
  const items = rows.map((b) => ({
    ...b,
    listingTitle: titles.get(b.listingId)?.title ?? "Shadow day",
    role: b.leadUserId === actor.id ? "lead" : b.guestUserId === actor.id || b.guardianUserId === actor.id ? "guest" : "org",
  }));
  return ok({ items });
});

export const POST = api({ auth: "required", rate: "write", requireVerifiedEmail: true }, async (ctx) => {
  const actor = ctx.actor!;
  const input = await ctx.body(bookingCreateSchema);
  const user = await (await C.users()).findOne({ _id: actor.id });
  if (!user) throw badRequest("Account not found.");
  const minor = user.ageBand === "15-17";
  if (minor && guardianLevelOf(user) === "none") {
    throw new ApiError(403, "Your parent or guardian needs to approve your account first. We've texted them a link.", "guardian_pending");
  }

  const listing = await listingsRepo.publicById(input.listingId);
  if (!listing) throw new ApiError(404, "This shadow day is no longer available.", "not_found");
  if (minor && !listing.acceptsTeens) throw new ApiError(403, "This Lead hosts adults only.", "adults_only");
  if (listing.leadUserId === actor.id) throw badRequest("You can't book your own shadow day.");

  const format = input.format;
  const listPrice = priceFor(listing, format);
  if (listPrice === null) throw new ApiError(400, `This Lead doesn't offer ${FORMAT_LABEL[format].toLowerCase()} days.`, "format_not_offered");

  // Verification level decides what may be booked (server-side, whatever the UI showed).
  const eligibility = canBook({
    ageBand: user.ageBand,
    verificationLevel: verificationLevelOf(user),
    guardianLevel: guardianLevelOf(user),
    format,
    leadTeenApproved: minor ? ((await latestApplication(listing.leadUserId))?.teensApproved ?? false) : false,
    venueType: listing.venueType,
    guardianCallDone: minor ? await guardianCallDone(user._id) : false,
  });
  if (!eligibility.ok) throw notEligible(eligibility);
  // Hybrid: some Leads host in person only after a good virtual session together.
  const hybridOf = format === "physical" ? await hybridUnlockFor(user._id, listing.leadUserId) : null;
  if (format === "physical" && listing.inPersonAfterVirtual && !hybridOf) {
    throw notEligible({ reason: "virtual_first", nextStep: "This Lead hosts in person after a virtual session together. Book the virtual session first." });
  }
  const guardianPays = minor && format === "physical";
  if (guardianPays && !user.guardianPhoneEnc) throw new ApiError(409, "We don't have your parent or guardian's phone number. Contact us to add it.", "guardian_phone_missing");

  const settings = await getSettings();
  if (settings.bookingsPaused) throw new ApiError(503, "Bookings are paused for a short while. Please try again later.", "bookings_paused");
  const startsAt = new Date(input.startsAt);
  if (startsAt.getTime() < Date.now() + settings.minNoticeHours * 3_600_000) throw badRequest(`Book at least ${settings.minNoticeHours} hours ahead.`);
  if ((listing.unavailableDates ?? []).includes(lagosDateKey(startsAt))) throw new ApiError(409, "The Lead isn't available that day. Please choose another date.", "unavailable");
  if (format === "virtual" && !validVirtualStart(startsAt)) throw badRequest("Virtual sessions start on the hour or half hour, between 8:00 and 19:00.");
  const endsAt = new Date(startsAt.getTime() + minutesFor(listing, format) * 60_000);

  const bookings = await C.bookings();
  const active = { $in: ["pending_payment", "pending_consent", "confirmed", "checked_in"] as BookingDoc["status"][] };
  const sameSlot = { listingId: listing._id, startsAt, format: format === "physical" ? { $in: ["physical", null] } : "virtual" };
  const taken = await bookings.countDocuments({ ...sameSlot, status: active } as never);
  if (taken >= listing.maxGuests) throw new ApiError(409, "That date is full. Please choose another.", "full");
  // The Lead can't be in two places at once: refuse anything overlapping their other bookings.
  const clash = await bookings.countDocuments({
    leadUserId: listing.leadUserId,
    status: active,
    startsAt: { $lt: endsAt },
    endsAt: { $gt: startsAt },
    $nor: [sameSlot],
  } as never);
  if (clash > 0) throw new ApiError(409, "The Lead is busy at that time. Please choose another time or date.", "unavailable");

  // The guest pays exactly the price of the chosen format. No fees are added at checkout.
  const price = priceBreakdown(listPrice);
  const checkInCode = String(randomInt(0, 10_000)).padStart(4, "0");
  const now = new Date();
  const bookingId = randomUUID();
  const booking: BookingDoc = {
    _id: bookingId,
    reference: `BK-${randomToken(6).replace(/[^A-Za-z0-9]/g, "").toUpperCase().slice(0, 8)}`,
    listingId: listing._id,
    leadUserId: listing.leadUserId,
    guestUserId: actor.id,
    guardianUserId: null,
    orgId: null,
    groupSize: 1,
    startsAt,
    endsAt,
    format,
    ...(hybridOf ? { hybridOf } : {}),
    status: "pending_payment",
    priceMinor: price.guestPays,
    commissionMinor: price.commission,
    leadReceivesMinor: price.leadReceives,
    currency: listing.currency,
    // Keyed hash (secret on the server), so the 4-digit code can't be brute-forced from a database copy.
    checkInCodeHash: lookupIndex(`${bookingId}:${checkInCode}`),
    checkInCodeEnc: seal(checkInCode),
    paymentReference: null,
    paidAt: null,
    consentId: null,
    createdAt: now,
    updatedAt: now,
  };
  await bookings.insertOne(booking);

  // Teens' in-person days are paid by the guardian (SMS payment link), never the teen.
  if (guardianPays && user.guardianPhoneEnc) {
    await sendGuardianPaymentLink({ booking, childFirstName: user.firstName, guardianPhoneEnc: user.guardianPhoneEnc, career: listing.career });
    return ok({ bookingId: booking._id, reference: booking.reference, total: price.guestPays, bookingFee: 0, paymentUrl: null, guardianPays: true }, 201);
  }

  const pay = await initializePayment({
    email: user.email,
    amountMinor: booking.priceMinor,
    currency: booking.currency,
    reference: booking.reference,
    callbackUrl: `${env().APP_ORIGIN}/account/bookings/${booking._id}`,
    bookingId: booking._id,
  });
  await bookings.updateOne({ _id: booking._id }, { $set: { paymentReference: pay.reference } });
  return ok({ bookingId: booking._id, reference: booking.reference, total: price.guestPays, bookingFee: 0, paymentUrl: pay.authorizationUrl }, 201);
});
