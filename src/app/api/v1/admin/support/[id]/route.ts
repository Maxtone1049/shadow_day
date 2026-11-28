import { z } from "zod";
import { api, ok, notFound } from "@/lib/server/http";
import { C } from "@/lib/server/db";
import { uuidParam } from "@/lib/server/features";
import { sendEmail } from "@/lib/server/mailer";
import { env } from "@/lib/server/env";
import { audit } from "@/lib/server/audit";

const schema = z.object({ message: z.string().trim().max(3000).optional().default(""), status: z.enum(["open", "waiting", "closed"]) });

// Reply to a support request (emailed to the person) and/or change its status.
export const POST = api({ auth: "required", permission: "support:manage", rate: "write" }, async (ctx) => {
  const id = uuidParam(ctx.params.id);
  const { message, status } = await ctx.body(schema);
  const tickets = await C.support();
  const t = await tickets.findOne({ _id: id });
  if (!t) throw notFound();
  const now = new Date();
  const update: Record<string, unknown> = { $set: { status, updatedAt: now } };
  if (message) update.$push = { messages: { from: "staff", staffId: ctx.actor!.id, body: message, at: now } };
  await tickets.updateOne({ _id: id }, update);
  if (message) {
    await sendEmail({
      to: t.email,
      subject: `Re: your Shadowday request ${t.reference}`,
      paragraphs: [`Hi ${t.firstName},`, ...message.split(/\n{2,}/), t.userId ? "You can reply from your account." : "Reply to this email or contact us again with your reference."],
      button: t.userId ? { label: "View in your account", url: `${env().APP_ORIGIN}/account#help` } : undefined,
      kind: "transactional",
      userId: t.userId ?? t._id,
    });
  }
  await audit({ actorId: ctx.actor!.id, action: "support.updated", targetType: "support_ticket", targetId: id, meta: { status, replied: !!message } });
  return ok({ ok: true });
});
