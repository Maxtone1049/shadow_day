import { api, ok, notFound } from "@/lib/server/http";
import { C } from "@/lib/server/db";
import { orgVerifySchema } from "@/lib/validation";
import { uuidParam } from "@/lib/server/features";
import { sendEmail } from "@/lib/server/mailer";
import { audit } from "@/lib/server/audit";

// Verify (or un-verify) a school or employer after checking it's real.
export const POST = api({ auth: "required", permission: "org:verify", rate: "write" }, async (ctx) => {
  const id = uuidParam(ctx.params.id);
  const { verify, reason } = await ctx.body(orgVerifySchema);
  const orgs = await C.orgs();
  const org = await orgs.findOne({ _id: id });
  if (!org) throw notFound();
  await orgs.updateOne({ _id: id }, { $set: verify ? { verifiedAt: new Date(), verifiedBy: ctx.actor!.id } : { verifiedAt: null, verifiedBy: null } });
  await audit({ actorId: ctx.actor!.id, action: verify ? "org.verified" : "org.unverified", targetType: "org", targetId: id, reason });
  const owner = await (await C.users()).findOne({ _id: org.createdBy }, { projection: { email: 1 } });
  if (owner && verify) await sendEmail({ to: owner.email, subject: `${org.name} is verified on Shadowday`, paragraphs: ["Your organisation is verified. You can now add people and book group days."], kind: "transactional", userId: owner._id });
  return ok({ ok: true });
});
