import { api, ok, notFound } from "@/lib/server/http";
import { C } from "@/lib/server/db";
import { reportResolveSchema } from "@/lib/validation";
import { uuidParam } from "@/lib/server/features";
import { audit } from "@/lib/server/audit";

// Moderation: hide the reported message or review (ratings are recalculated),
// pause a reported listing, or dismiss the report.
export const POST = api({ auth: "required", permission: "content:moderate", rate: "write" }, async (ctx) => {
  const id = uuidParam(ctx.params.id);
  const { action, resolution } = await ctx.body(reportResolveSchema);
  const reports = await C.reports();
  const r = await reports.findOne({ _id: id, status: "open" });
  if (!r) throw notFound();
  const now = new Date();
  if (action === "hide" && r.targetType === "message") {
    await (await C.messages()).updateOne({ _id: r.targetId }, { $set: { hiddenAt: now } });
  } else if (action === "hide" && r.targetType === "review") {
    const rv = await (await C.reviews()).findOne({ _id: r.targetId, hiddenAt: null });
    if (rv) {
      await (await C.reviews()).updateOne({ _id: rv._id }, { $set: { hiddenAt: now } });
      await (await C.listings()).updateOne({ _id: rv.listingId, ratingCount: { $gt: 0 } }, { $inc: { ratingSum: -rv.rating, ratingCount: -1 } });
    }
  } else if ((action === "pause_listing" || action === "hide") && r.targetType === "listing") {
    await (await C.listings()).updateOne({ _id: r.targetId }, { $set: { status: "paused", pausedByAdmin: true, updatedAt: now } });
  }
  const status = action === "dismiss" ? "dismissed" : "actioned";
  // Close every open report about the same thing.
  await reports.updateMany({ targetType: r.targetType, targetId: r.targetId, status: "open" }, { $set: { status, resolvedBy: ctx.actor!.id, resolvedAt: now, resolution } });
  await audit({ actorId: ctx.actor!.id, action: `report.${status}`, targetType: r.targetType, targetId: r.targetId, reason: resolution, meta: { action } });
  return ok({ ok: true });
});
