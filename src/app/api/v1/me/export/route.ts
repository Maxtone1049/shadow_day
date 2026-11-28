import { NextResponse } from "next/server";
import { api } from "@/lib/server/http";
import { C } from "@/lib/server/db";
import { bookingsRepo } from "@/lib/server/repo";
import { publicUser } from "@/lib/server/auth";
import { audit } from "@/lib/server/audit";

// Right of access / data portability: a person can download everything we hold about them.
export const GET = api({ auth: "required", rate: "upload" }, async (ctx) => {
  const actor = ctx.actor!;
  const user = await (await C.users()).findOne({ _id: actor.id });
  const bookings = await bookingsRepo.list(actor, { $or: [{ guestUserId: actor.id }, { guardianUserId: actor.id }] }, 100);
  const consents = await (await C.consents())
    .find({ childUserId: actor.id }, { projection: { tokenHash: 0, otpHash: 0, guardianPhoneEnc: 0 } })
    .toArray();
  // ID-check results only (no hashes or provider references).
  const idChecks = await (await C.idVerifications()).find({ userId: actor.id }, { projection: { status: 1, nameMatch: 1, livenessPassed: 1, createdAt: 1, decidedAt: 1 } }).toArray();
  await audit({ actorId: actor.id, action: "user.data_export", targetType: "user", targetId: actor.id });
  const data = {
    exportedAt: new Date().toISOString(),
    profile: user ? { ...publicUser(user), createdAt: user.createdAt, marketingOptInAt: user.marketingOptInAt } : null,
    bookings: bookings.map((b) => ({ reference: b.reference, startsAt: b.startsAt, status: b.status, priceMinor: b.priceMinor, currency: b.currency })),
    consents: consents.map((c) => ({ kind: c.kind, signedAt: c.signedAt, filmingAllowed: c.filmingAllowed, textVersion: c.textVersion })),
    idChecks: idChecks.map((v) => ({ status: v.status, nameMatch: v.nameMatch, selfiePassed: v.livenessPassed, startedAt: v.createdAt, decidedAt: v.decidedAt })),
  };
  return new NextResponse(JSON.stringify(data, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": 'attachment; filename="shadowday-my-data.json"',
      "Cache-Control": "no-store",
    },
  });
});
