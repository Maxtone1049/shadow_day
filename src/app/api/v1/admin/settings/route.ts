import { api, ok } from "@/lib/server/http";
import { C } from "@/lib/server/db";
import { settingsSchema } from "@/lib/validation";
import { clearSettingsCache } from "@/lib/server/settings";
import { audit } from "@/lib/server/audit";

// Platform switches: pause bookings or sign-ups in an emergency, a site-wide
// banner, and minimum booking notice. Every change needs a reason.
export const PUT = api({ auth: "required", permission: "settings:manage", rate: "write" }, async (ctx) => {
  const { reason, ...values } = await ctx.body(settingsSchema);
  await (await C.settings()).updateOne({ _id: "platform" }, { $set: { ...values, updatedBy: ctx.actor!.id, updatedAt: new Date() } }, { upsert: true });
  clearSettingsCache();
  await audit({ actorId: ctx.actor!.id, action: "settings.updated", targetType: "settings", targetId: "platform", reason, meta: values });
  return ok({ ok: true, message: "Saved. Other servers pick it up within 30 seconds." });
});
