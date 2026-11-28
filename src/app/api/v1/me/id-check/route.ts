import { api, ok, ApiError, badRequest } from "@/lib/server/http";
import { C } from "@/lib/server/db";
import { adultIdCheckSchema } from "@/lib/validation";
import { normalizePhone } from "@/lib/core/phone";
import { startAdultIdCheck, idChecksAvailable } from "@/lib/server/identity";

// Status of the adult's own ID check (the app polls GET /me for the level itself).
export const GET = api({ auth: "required", rate: "read" }, async (ctx) => {
  const latest = await (await C.idVerifications()).find({ userId: ctx.actor!.id }, { projection: { status: 1, createdAt: 1, decidedAt: 1 } }).sort({ createdAt: -1 }).limit(1).next();
  return ok({ available: idChecksAvailable(), latest: latest ? { status: latest.status, createdAt: latest.createdAt, decidedAt: latest.decidedAt } : null });
});

// Starts an adult's own ID check (needed for in-person days).
export const POST = api({ auth: "required", rate: "otp", requireVerifiedEmail: true }, async (ctx) => {
  const input = await ctx.body(adultIdCheckSchema);
  const user = await (await C.users()).findOne({ _id: ctx.actor!.id });
  if (!user) throw badRequest("Account not found.");
  const phone = normalizePhone(input.phone);
  if (!phone) throw Object.assign(new ApiError(400, "Enter a valid phone number.", "bad_request"), { fields: { phone: "Enter a valid phone number." } });
  const { sessionUrl } = await startAdultIdCheck({ user, details: { ...input, phone } });
  return ok({ sessionUrl });
});
