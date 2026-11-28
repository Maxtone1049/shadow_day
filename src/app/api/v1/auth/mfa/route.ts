import { api, ok, ApiError, forbidden } from "@/lib/server/http";
import { C } from "@/lib/server/db";
import { codeSchema } from "@/lib/validation";
import { generateTotpSecret, verifyTotp } from "@/lib/core/totp";
import { markMfaVerified } from "@/lib/server/session";
import { isAdmin } from "@/lib/core/rbac";
import { seal, unseal } from "@/lib/server/crypto";
import { audit } from "@/lib/server/audit";

// Two-step verification for admins (authenticator app, RFC 6238).
// GET: first-time setup returns the secret to add to the authenticator app.
// POST: checks a 6-digit code and unlocks admin powers for this session.

export const GET = api({ auth: "required", rate: "otp" }, async (ctx) => {
  if (!isAdmin(ctx.actor!)) throw forbidden();
  const users = await C.users();
  const user = await users.findOne({ _id: ctx.actor!.id });
  if (!user) throw forbidden();
  // Once a code has been used successfully the secret is locked and never shown again.
  if (user.totpSecret && user.totpLastCounter >= 0) return ok({ enrolled: true });
  const secret = generateTotpSecret();
  await users.updateOne({ _id: user._id }, { $set: { totpSecret: seal(secret), totpLastCounter: -1 } });
  const label = encodeURIComponent(`Shadowday Admin:${user.email}`);
  return ok({ enrolled: false, secret, otpauthUrl: `otpauth://totp/${label}?secret=${secret}&issuer=Shadowday%20Admin&digits=6&period=30` });
});

export const POST = api({ auth: "required", rate: "otp" }, async (ctx) => {
  if (!isAdmin(ctx.actor!) || !ctx.token) throw forbidden();
  const { code } = await ctx.body(codeSchema);
  const users = await C.users();
  const user = await users.findOne({ _id: ctx.actor!.id });
  if (!user?.totpSecret) throw new ApiError(400, "Set up two-step verification first.", "mfa_not_enrolled");
  const counter = verifyTotp(unseal(user.totpSecret), code, Date.now(), user.totpLastCounter);
  if (counter === null) {
    await audit({ actorId: user._id, action: "admin.mfa_failed", targetType: "user", targetId: user._id, meta: { ip: ctx.ip } });
    throw new ApiError(400, "That code isn't right.", "code_wrong");
  }
  await users.updateOne({ _id: user._id }, { $set: { totpLastCounter: counter } });
  await markMfaVerified(ctx.token);
  await audit({ actorId: user._id, action: "admin.mfa_passed", targetType: "user", targetId: user._id, meta: { ip: ctx.ip } });
  return ok({ ok: true });
});
