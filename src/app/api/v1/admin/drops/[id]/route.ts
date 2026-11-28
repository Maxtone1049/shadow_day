import { api, ok, notFound } from "@/lib/server/http";
import { C } from "@/lib/server/db";
import { uuidParam } from "@/lib/server/features";
import { audit } from "@/lib/server/audit";

export const DELETE = api({ auth: "required", permission: "drops:manage", rate: "write" }, async (ctx) => {
  const id = uuidParam(ctx.params.id);
  const res = await (await C.drops()).deleteOne({ _id: id });
  if (!res || (res as { deletedCount?: number }).deletedCount === 0) throw notFound();
  await audit({ actorId: ctx.actor!.id, action: "drop.deleted", targetType: "drop", targetId: id });
  return ok({ ok: true });
});
