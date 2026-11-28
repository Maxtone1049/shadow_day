import { z } from "zod";
import { api, ok, notFound, forbidden } from "@/lib/server/http";
import { C } from "@/lib/server/db";
import { destroyAllSessions } from "@/lib/server/session";
import { audit } from "@/lib/server/audit";

const schema = z.object({ suspend: z.boolean(), reason: z.string().trim().min(3).max(1000) });

export const POST = api({ auth: "required", permission: "user:suspend", rate: "write" }, async (ctx) => {
  const id = z.string().uuid().safeParse(ctx.params.id);
  if (!id.success) throw notFound();
  if (id.data === ctx.actor!.id) throw forbidden();
  const { suspend, reason } = await ctx.body(schema);
  const users = await C.users();
  const target = await users.findOne({ _id: id.data }, { projection: { roles: 1 } });
  if (!target) throw notFound();
  // Only a super admin can suspend another admin.
  const targetIsAdmin = target.roles.some((r) => r.startsWith("admin_") || r === "super_admin");
  if (targetIsAdmin && !ctx.actor!.roles.includes("super_admin")) throw forbidden();
  await users.updateOne({ _id: id.data }, { $set: { suspendedAt: suspend ? new Date() : null, updatedAt: new Date() } });
  if (suspend) await destroyAllSessions(id.data);
  await audit({ actorId: ctx.actor!.id, action: suspend ? "user.suspended" : "user.unsuspended", targetType: "user", targetId: id.data, reason });
  return ok({ ok: true });
});
