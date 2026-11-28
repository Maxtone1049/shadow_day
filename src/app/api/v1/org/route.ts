import { randomUUID } from "node:crypto";
import { api, ok, ApiError } from "@/lib/server/http";
import { C } from "@/lib/server/db";
import { orgCreateSchema } from "@/lib/validation";
import { activeCities } from "@/lib/server/settings";
import { audit } from "@/lib/server/audit";

// Schools and employers. The person who creates the organisation becomes its
// admin. Nothing can be booked until Shadowday verifies it (Admin › Schools and employers).

export const GET = api({ auth: "required", rate: "read" }, async (ctx) => {
  const actor = ctx.actor!;
  if (!actor.orgId) return ok({ org: null });
  const org = await (await C.orgs()).findOne({ _id: actor.orgId });
  return ok({ org: org ? { _id: org._id, name: org.name, type: org.type, city: org.city, verified: !!org.verifiedAt, packageDaysLeft: org.packageDaysLeft } : null, role: actor.orgRole });
});

export const POST = api({ auth: "required", rate: "write", requireVerifiedEmail: true }, async (ctx) => {
  const actor = ctx.actor!;
  if (actor.orgId) throw new ApiError(409, "You already belong to an organisation.", "already_member");
  const user = await (await C.users()).findOne({ _id: actor.id }, { projection: { ageBand: 1 } });
  if (user?.ageBand !== "18+") throw new ApiError(403, "Organisation accounts are for staff aged 18 or over.", "adults_only");
  const input = await ctx.body(orgCreateSchema);
  if (!(await activeCities()).some((c) => c.slug === input.city)) throw Object.assign(new ApiError(400, "Choose a city from the list.", "bad_request"), { fields: { city: "Choose a city from the list." } });
  const id = randomUUID();
  const now = new Date();
  await (await C.orgs()).insertOne({ _id: id, name: input.name, type: input.type, city: input.city, website: input.website, createdBy: actor.id, verifiedAt: null, verifiedBy: null, packageDaysLeft: 0, createdAt: now });
  await (await C.users()).updateOne({ _id: actor.id, orgId: null }, { $set: { orgId: id, orgRole: "org_admin", updatedAt: now } });
  await audit({ actorId: actor.id, action: "org.created", targetType: "org", targetId: id, meta: { type: input.type } });
  return ok({ ok: true, orgId: id, message: "Thanks. We'll verify your organisation, usually within 3 working days." }, 201);
});
