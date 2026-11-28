import { randomUUID } from "node:crypto";
import { api, ok, forbidden, badRequest } from "@/lib/server/http";
import { C } from "@/lib/server/db";
import { orgMemberSchema } from "@/lib/validation";
import { orgMemberScope } from "@/lib/core/rbac";
import { normalizePhone } from "@/lib/core/phone";
import { seal } from "@/lib/server/crypto";
import { audit } from "@/lib/server/audit";

// Students or staff who go on group days. Record-level scope: an organisation
// only ever sees its own members. Guardian phone numbers are encrypted and
// never returned; the list only says whether one is on file.

export const GET = api({ auth: "required", rate: "read" }, async (ctx) => {
  const scope = orgMemberScope(ctx.actor!);
  if (!scope) throw forbidden();
  const rows = await (await C.orgMembers()).find(scope, { projection: { guardianPhoneEnc: 1, firstName: 1, className: 1, under18: 1 } }).sort({ className: 1, firstName: 1 }).limit(1000).toArray();
  return ok({ items: rows.map((m) => ({ _id: m._id, firstName: m.firstName, className: m.className, under18: m.under18, hasGuardianPhone: !!m.guardianPhoneEnc })) });
});

export const POST = api({ auth: "required", rate: "write", requireVerifiedEmail: true }, async (ctx) => {
  const actor = ctx.actor!;
  if (!actor.orgId || (actor.orgRole !== "org_admin" && actor.orgRole !== "org_teacher")) throw forbidden();
  const input = await ctx.body(orgMemberSchema);
  let guardianPhoneEnc: string | null = null;
  if (input.guardianPhone) {
    const p = normalizePhone(input.guardianPhone);
    if (!p) throw Object.assign(badRequest("Enter a valid phone number."), { fields: { guardianPhone: "Enter a valid phone number." } });
    guardianPhoneEnc = seal(p);
  }
  const id = randomUUID();
  await (await C.orgMembers()).insertOne({ _id: id, orgId: actor.orgId, firstName: input.firstName, className: input.className, under18: input.under18, guardianPhoneEnc, createdAt: new Date() });
  await audit({ actorId: actor.id, action: "org.member_added", targetType: "org_member", targetId: id });
  return ok({ ok: true, memberId: id }, 201);
});
