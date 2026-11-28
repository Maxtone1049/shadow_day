import { z } from "zod";
import { api, ok, notFound } from "@/lib/server/http";
import { C, col } from "@/lib/server/db";
import { leadDecisionSchema } from "@/lib/validation";
import { audit } from "@/lib/server/audit";
import { sendEmail } from "@/lib/server/mailer";

type LeadApplication = {
  _id: string;
  userId: string;
  status: "pending" | "info_requested" | "approved" | "rejected";
  teensApproved: boolean;
  decidedBy: string | null;
  decidedAt: Date | null;
};

// Approve or reject a Lead application. Server-side permission "lead:approve"
// (Operations or Super admin, after two-step verification). Every decision
// needs a reason and is written to the audit log.
export const POST = api({ auth: "required", permission: "lead:approve", rate: "write" }, async (ctx) => {
  const appId = z.string().uuid().safeParse(ctx.params.id);
  if (!appId.success) throw notFound();
  const { decision, reason } = await ctx.body(leadDecisionSchema);
  const apps = await col<LeadApplication>("lead_applications");
  const app = await apps.findOne({ _id: appId.data });
  if (!app) throw notFound();

  const now = new Date();
  const status = decision === "reject" ? "rejected" : decision === "request_info" ? "info_requested" : "approved";
  await apps.updateOne(
    { _id: app._id },
    { $set: { status, teensApproved: decision === "approve_teens", decidedBy: ctx.actor!.id, decidedAt: now } },
  );
  const users = await C.users();
  if (status === "approved") {
    await users.updateOne({ _id: app.userId }, { $addToSet: { roles: "lead" }, $set: { updatedAt: now } });
    await (await C.listings()).updateMany({ leadUserId: app.userId, status: "pending" }, { $set: { status: "published", acceptsTeens: decision === "approve_teens", updatedAt: now } });
  }
  await audit({ actorId: ctx.actor!.id, action: `lead.${decision}`, targetType: "lead_application", targetId: app._id, reason });

  const user = await users.findOne({ _id: app.userId });
  if (user) {
    const messages: Record<string, string> = {
      approve_adults: "Good news: you're approved as a Shadowday Lead for adult guests.",
      approve_teens: "Good news: you're approved as a Shadowday Lead for adults and teens with guardian consent.",
      request_info: `We need a little more information to finish checking your application: ${reason}`,
      reject: "Thank you for applying. We can't approve your application at this time.",
    };
    await sendEmail({ to: user.email, subject: "Your Shadowday Lead application", paragraphs: [messages[decision]], kind: "transactional", userId: user._id });
  }
  return ok({ ok: true, status });
});
