import { api, ok } from "@/lib/server/http";
import { C } from "@/lib/server/db";
import { catalogSchema } from "@/lib/validation";
import { slugify } from "@/lib/core/slug";
import { audit } from "@/lib/server/audit";

// Careers and cities: add one, or switch it on/off. Cities control where
// listings and organisations can be created and the search filter.
export const POST = api({ auth: "required", permission: "catalog:manage", rate: "write" }, async (ctx) => {
  const { kind, name, active } = await ctx.body(catalogSchema);
  const slug = slugify(name, 60);
  const id = `${kind}:${slug}`;
  await (await C.catalog()).updateOne({ _id: id }, { $set: { kind, slug, name, active, updatedAt: new Date() } }, { upsert: true });
  await audit({ actorId: ctx.actor!.id, action: "catalog.saved", targetType: "catalog", targetId: id, meta: { active } });
  return ok({ ok: true, id });
});
