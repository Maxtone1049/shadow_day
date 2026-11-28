import { randomUUID } from "node:crypto";
import { api, ok, ApiError } from "@/lib/server/http";
import { C } from "@/lib/server/db";
import { dropSchema } from "@/lib/validation";
import { audit } from "@/lib/server/audit";

// Shadow Drops: a limited set of featured shadow days shown on the home page and in the app.
export const POST = api({ auth: "required", permission: "drops:manage", rate: "write" }, async (ctx) => {
  const input = await ctx.body(dropSchema);
  const found = await (await C.listings()).countDocuments({ _id: { $in: input.listingIds }, status: "published" });
  if (found !== new Set(input.listingIds).size) throw new ApiError(400, "Every listing in a drop must be published.", "bad_request");
  const id = randomUUID();
  await (await C.drops()).insertOne({ _id: id, title: input.title, description: input.description, listingIds: [...new Set(input.listingIds)], startsAt: new Date(input.startsAt), endsAt: new Date(input.endsAt), createdBy: ctx.actor!.id, createdAt: new Date() });
  await audit({ actorId: ctx.actor!.id, action: "drop.created", targetType: "drop", targetId: id });
  return ok({ ok: true, dropId: id }, 201);
});
