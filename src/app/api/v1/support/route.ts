import { randomUUID } from "node:crypto";
import { api, ok } from "@/lib/server/http";
import { C } from "@/lib/server/db";
import { supportSchema } from "@/lib/validation";
import { shortRef } from "@/lib/server/features";
import { sendEmail } from "@/lib/server/mailer";
import { audit } from "@/lib/server/audit";

// Support requests from the Contact page and the app. Signed-in people's
// requests are linked to their account (the account email is used, not the
// typed one, so nobody can attach a request to someone else's account).

export const GET = api({ auth: "required", rate: "read" }, async (ctx) => {
  const rows = await (await C.support()).find({ userId: ctx.actor!.id }).sort({ updatedAt: -1 }).limit(30).toArray();
  return ok({ items: rows.map((t) => ({ _id: t._id, reference: t.reference, topic: t.topic, status: t.status, messages: t.messages.map((m) => ({ from: m.from, body: m.body, at: m.at })), updatedAt: t.updatedAt })) });
});

export const POST = api({ auth: "optional", rate: "publicForm" }, async (ctx) => {
  const input = await ctx.body(supportSchema);
  let email = input.email;
  let userId: string | null = null;
  if (ctx.actor) {
    const u = await (await C.users()).findOne({ _id: ctx.actor.id }, { projection: { email: 1 } });
    if (u) {
      email = u.email;
      userId = u._id;
    }
  }
  const now = new Date();
  const ticket = {
    _id: randomUUID(),
    reference: shortRef("SUP"),
    userId,
    email,
    firstName: input.firstName,
    topic: input.topic,
    bookingRef: input.bookingRef || null,
    status: "open" as const,
    messages: [{ from: "user" as const, staffId: null, body: input.message, at: now }],
    createdAt: now,
    updatedAt: now,
  };
  await (await C.support()).insertOne(ticket);
  await audit({ actorId: userId, action: "support.created", targetType: "support_ticket", targetId: ticket._id, meta: { topic: input.topic } });
  await sendEmail({
    to: email,
    subject: `We've got your message (${ticket.reference})`,
    paragraphs: [`Hi ${input.firstName}, thanks for contacting Shadowday. Your reference is ${ticket.reference}. We reply within 2 working days.`, "If anyone is in danger, call 112 first."],
    kind: "transactional",
    userId: userId ?? ticket._id,
  });
  return ok({ ok: true, reference: ticket.reference, message: `Thanks. Your reference is ${ticket.reference}. We've emailed you a copy and reply within 2 working days.` }, 201);
});
