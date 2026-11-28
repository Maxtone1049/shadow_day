import { NextResponse } from "next/server";
import { api, notFound } from "@/lib/server/http";
import { C } from "@/lib/server/db";
import { uuidParam } from "@/lib/server/features";
import { publicUser } from "@/lib/server/auth";
import { audit } from "@/lib/server/audit";

// Answer a subject access request on someone's behalf (e.g. a guardian asking
// for their child's data). Requires user:export and a reason in the query.
export const GET = api({ auth: "required", permission: "user:export", rate: "upload" }, async (ctx) => {
  const id = uuidParam(ctx.params.id);
  const reason = (ctx.req.nextUrl.searchParams.get("reason") ?? "").trim().slice(0, 300);
  if (reason.length < 3) return NextResponse.json({ error: "Give a reason." }, { status: 400 });
  const user = await (await C.users()).findOne({ _id: id });
  if (!user) throw notFound();
  const [bookings, consents, reviews, tickets] = await Promise.all([
    (await C.bookings()).find({ $or: [{ guestUserId: id }, { guardianUserId: id }, { leadUserId: id }] }, { projection: { checkInCodeHash: 0, checkInCodeEnc: 0 } }).limit(500).toArray(),
    (await C.consents()).find({ childUserId: id }, { projection: { tokenHash: 0, otpHash: 0, guardianPhoneEnc: 0 } }).toArray(),
    (await C.reviews()).find({ guestUserId: id }).toArray(),
    (await C.support()).find({ userId: id }).toArray(),
  ]);
  await audit({ actorId: ctx.actor!.id, action: "user.exported_by_staff", targetType: "user", targetId: id, reason });
  const data = { exportedAt: new Date().toISOString(), profile: publicUser(user), bookings, consents, reviews, supportRequests: tickets };
  return new NextResponse(JSON.stringify(data, null, 2), {
    headers: { "Content-Type": "application/json; charset=utf-8", "Content-Disposition": `attachment; filename="shadowday-user-${id.slice(0, 8)}.json"`, "Cache-Control": "no-store" },
  });
});
