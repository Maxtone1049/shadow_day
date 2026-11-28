import { randomUUID } from "node:crypto";
import { api, ok, notFound } from "@/lib/server/http";
import { C } from "@/lib/server/db";
import { invoiceSchema } from "@/lib/validation";
import { shortRef } from "@/lib/server/features";
import { audit } from "@/lib/server/audit";

// Issue an invoice for a school or employer package (group days).
export const POST = api({ auth: "required", permission: "finance:manage", rate: "write" }, async (ctx) => {
  const input = await ctx.body(invoiceSchema);
  if (!(await (await C.orgs()).findOne({ _id: input.orgId }, { projection: { _id: 1 } }))) throw notFound();
  const id = randomUUID();
  const number = shortRef(`INV-${new Date().getUTCFullYear()}`);
  await (await C.invoices()).insertOne({ _id: id, number, orgId: input.orgId, description: input.description, days: input.days, amountMinor: input.amountMinor, currency: "NGN", status: "issued", issuedBy: ctx.actor!.id, issuedAt: new Date(), paidAt: null });
  await audit({ actorId: ctx.actor!.id, action: "invoice.issued", targetType: "invoice", targetId: id, meta: { amountMinor: input.amountMinor, days: input.days } });
  return ok({ ok: true, invoiceId: id, number }, 201);
});
