import { api, ok, forbidden, notFound } from "@/lib/server/http";
import { C } from "@/lib/server/db";
import { uuidParam } from "@/lib/server/features";
import { audit } from "@/lib/server/audit";

// Remove a member (and their guardian phone) from the organisation.
export const DELETE = api({ auth: "required", rate: "write" }, async (ctx) => {
  const actor = ctx.actor!;
  if (!actor.orgId || (actor.orgRole !== "org_admin" && actor.orgRole !== "org_teacher")) throw forbidden();
  const id = uuidParam(ctx.params.id);
  const res = await (await C.orgMembers()).deleteOne({ _id: id, orgId: actor.orgId });
  if (!res || (res as { deletedCount?: number }).deletedCount === 0) throw notFound();
  await audit({ actorId: actor.id, action: "org.member_removed", targetType: "org_member", targetId: id });
  return ok({ ok: true });
});
