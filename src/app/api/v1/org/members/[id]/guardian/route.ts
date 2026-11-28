import { api, ok, forbidden, notFound, ApiError } from "@/lib/server/http";
import { C } from "@/lib/server/db";
import { uuidParam } from "@/lib/server/features";
import { orgMemberScope } from "@/lib/core/rbac";
import { schoolGuardianConfirmSchema } from "@/lib/validation";
import { confirmGuardianBySchool } from "@/lib/server/guardians";

// School route: a verified school's admin or teacher confirms a student's
// guardian from the school's own records. Declaration and name are audited.
export const POST = api({ auth: "required", rate: "write", requireVerifiedEmail: true }, async (ctx) => {
  const actor = ctx.actor!;
  if (!actor.orgId || (actor.orgRole !== "org_admin" && actor.orgRole !== "org_teacher")) throw forbidden();
  const id = uuidParam(ctx.params.id);
  const input = await ctx.body(schoolGuardianConfirmSchema);
  const org = await (await C.orgs()).findOne({ _id: actor.orgId });
  if (!org?.verifiedAt || org.type !== "school") throw new ApiError(403, "Only verified schools can confirm guardians.", "forbidden");
  const scope = orgMemberScope(actor);
  if (!scope) throw forbidden();
  const member = await (await C.orgMembers()).findOne({ $and: [scope, { _id: id, orgId: actor.orgId }] });
  if (!member) throw notFound();
  await confirmGuardianBySchool({ member, actorId: actor.id, confirmedByName: input.confirmedByName });
  return ok({ ok: true });
});
