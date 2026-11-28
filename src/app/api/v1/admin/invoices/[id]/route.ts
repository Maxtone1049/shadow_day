import { z } from "zod";
import { api, ok, notFound } from "@/lib/server/http";
import { C } from "@/lib/server/db";
import { uuidParam } from "@/lib/server/features";
import { audit } from "@/lib/server/audit";

const schema = z.object({ action: z.enum(["paid", "void"]), reason: z.string().trim().min(3).max(500) });

// Mark an invoice paid (adds its group days to the organisation's package) or void it.
export const POST = api({ auth: "required", permission: "finance:manage", rate: "write" }, async (ctx) => {
  const id = uuidParam(ctx.params.id);
  const { action, reason } = await ctx.body(schema);
  const invoices = await C.invoices();
  const inv = await invoices.findOne({ _id: id, status: "issued" });
  if (!inv) throw notFound();
  const res = await invoices.updateOne({ _id: id, status: "issued" }, { $set: action === "paid" ? { status: "paid", paidAt: new Date() } : { status: "void" } });
  if (res.modifiedCount && action === "paid") await (await C.orgs()).updateOne({ _id: inv.orgId }, { $inc: { packageDaysLeft: inv.days } });
  await audit({ actorId: ctx.actor!.id, action: `invoice.${action}`, targetType: "invoice", targetId: id, reason });
  return ok({ ok: true });
});
