import { api, ok, notFound, ApiError } from "@/lib/server/http";
import { C } from "@/lib/server/db";
import { uuidParam } from "@/lib/server/features";
import { sendEmail } from "@/lib/server/mailer";
import { audiences } from "@/lib/server/comms";
import { audit } from "@/lib/server/audit";

const BATCH = 100;

// Sends the next 100 recipients of a campaign. Admin › Messages and alerts
// calls this repeatedly with a progress bar, so no single request runs long.
export const POST = api({ auth: "required", permission: "comms:manage", rate: "write" }, async (ctx) => {
  const id = uuidParam(ctx.params.id);
  const campaigns = await C.campaigns();
  const c = await campaigns.findOne({ _id: id });
  if (!c) throw notFound();
  if (c.status === "sent") throw new ApiError(409, "This campaign has already been sent.", "sent");
  const filter = { ...audiences[c.audience], ...(c.lastUserId ? { _id: { $gt: c.lastUserId } } : {}) };
  const users = await (await C.users()).find(filter, { projection: { email: 1 } }).sort({ _id: 1 }).limit(BATCH).toArray();
  let sent = 0;
  for (const u of users) {
    if (await sendEmail({ to: u.email, subject: c.subject, paragraphs: c.paragraphs, kind: "marketing", userId: u._id })) sent++;
  }
  const done = users.length < BATCH;
  await campaigns.updateOne({ _id: id }, {
    $set: { status: done ? "sent" : "sending", lastUserId: users.length ? users[users.length - 1]._id : c.lastUserId, ...(done ? { sentAt: new Date() } : {}) },
    $inc: { sentCount: sent },
  });
  if (done) await audit({ actorId: ctx.actor!.id, action: "campaign.sent", targetType: "campaign", targetId: id, meta: { total: c.sentCount + sent } });
  return ok({ ok: true, sentThisBatch: sent, totalSent: c.sentCount + sent, done });
});
