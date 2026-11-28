import { api, ok, notFound } from "@/lib/server/http";
import { C } from "@/lib/server/db";
import { unseal } from "@/lib/server/crypto";
import { audit } from "@/lib/server/audit";
import { uuidParam } from "@/lib/server/features";
import { guardianCallDecisionSchema } from "@/lib/validation";
import { decideGuardianCall } from "@/lib/server/guardians";

// Staff record the guardian video call: passed (unlocks in-person days) or failed.
export const POST = api({ auth: "required", permission: "safety:manage", rate: "write" }, async (ctx) => {
  const id = uuidParam(ctx.params.id);
  const input = await ctx.body(guardianCallDecisionSchema);
  await decideGuardianCall({ verificationId: id, staffId: ctx.actor!.id, decision: input.decision, reason: input.reason });
  return ok({ ok: true });
});

// Shows the guardian's phone number (the one that approved by SMS) so staff can
// arrange the video call. Each reveal is audited.
export const GET = api({ auth: "required", permission: "safety:manage", rate: "read" }, async (ctx) => {
  const id = uuidParam(ctx.params.id);
  const v = await (await C.guardianVerifications()).findOne({ _id: id }, { projection: { childUserId: 1 } });
  if (!v) throw notFound();
  const child = await (await C.users()).findOne({ _id: v.childUserId }, { projection: { guardianPhoneEnc: 1 } });
  if (!child?.guardianPhoneEnc) throw notFound();
  await audit({ actorId: ctx.actor!.id, action: "identity.guardian.phone_viewed", targetType: "guardian_verification", targetId: id });
  return ok({ phone: unseal(child.guardianPhoneEnc) });
});
