import { api, ok, notFound, ApiError } from "@/lib/server/http";
import { C } from "@/lib/server/db";
import { teamRoleSchema } from "@/lib/validation";
import { roleChangeAllowed, ADMIN_ROLES } from "@/lib/core/platform";
import { destroyAllSessions } from "@/lib/server/session";
import { audit } from "@/lib/server/audit";
import type { Role } from "@/lib/core/rbac";

// Give or remove admin roles (super admins only). The person must already
// have a verified, adult account. Their sessions are ended so the change
// applies at once; new admins set up two-step verification at next sign-in.
export const PUT = api({ auth: "required", permission: "team:manage", rate: "write" }, async (ctx) => {
  const actor = ctx.actor!;
  const { email, roles, reason } = await ctx.body(teamRoleSchema);
  const users = await C.users();
  const target = await users.findOne({ email });
  if (!target) throw notFound();
  if (!target.emailVerifiedAt || target.ageBand !== "18+" || target.suspendedAt || target.deletionRequestedAt) throw new ApiError(400, "This account can't be given admin access.", "ineligible");
  const superAdminCount = await users.countDocuments({ roles: "super_admin", suspendedAt: null });
  const check = roleChangeAllowed({ actorId: actor.id, actorRoles: actor.roles, targetId: target._id, nextAdminRoles: roles, targetIsSuperAdmin: target.roles.includes("super_admin"), superAdminCount });
  if (!check.ok) throw new ApiError(403, check.reason, "not_allowed");
  const keep = target.roles.filter((r) => !(ADMIN_ROLES as readonly string[]).includes(r));
  const next = [...new Set([...keep, ...roles])] as Role[];
  const update: Record<string, unknown> = { roles: next, updatedAt: new Date() };
  // Removing all admin roles also clears their authenticator so it can't be reused.
  if (roles.length === 0) Object.assign(update, { totpSecret: null, totpLastCounter: -1 });
  await users.updateOne({ _id: target._id }, { $set: update });
  await destroyAllSessions(target._id);
  await audit({ actorId: actor.id, action: "team.roles_changed", targetType: "user", targetId: target._id, reason, meta: { roles } });
  return ok({ ok: true });
});
