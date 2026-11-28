import { randomUUID } from "node:crypto";
import { api, ok, ApiError, badRequest } from "@/lib/server/http";
import { C } from "@/lib/server/db";
import { leadApplicationSchema } from "@/lib/validation";
import { normalizePhone } from "@/lib/core/phone";
import { seal, lookupIndex } from "@/lib/server/crypto";
import { latestApplication, assertOwnUpload } from "@/lib/server/lead";
import { audit } from "@/lib/server/audit";

// Apply to host. Leads must be 18+, give their career, workplace and city,
// and upload an ID document and proof of work (private, deleted 90 days after
// the decision). A person reviews every application (Admin › Lead approvals).

export const GET = api({ auth: "required", rate: "read" }, async (ctx) => {
  const app = await latestApplication(ctx.actor!.id);
  return ok({
    isLead: ctx.actor!.roles.includes("lead"),
    application: app ? { _id: app._id, status: app.status, career: app.career, workplace: app.workplace, city: app.city, teensApproved: app.teensApproved, createdAt: app.createdAt, decidedAt: app.decidedAt } : null,
  });
});

export const POST = api({ auth: "required", rate: "write", requireVerifiedEmail: true }, async (ctx) => {
  const actor = ctx.actor!;
  const user = await (await C.users()).findOne({ _id: actor.id }, { projection: { ageBand: 1, roles: 1 } });
  if (!user || user.ageBand !== "18+") throw new ApiError(403, "Leads must be 18 or over.", "adults_only");
  if (user.roles.includes("lead")) throw new ApiError(409, "You're already an approved Lead.", "already_lead");
  const existing = await latestApplication(actor.id);
  if (existing?.status === "pending") throw new ApiError(409, "Your application is being reviewed. We'll email you.", "pending");
  if (existing?.status === "rejected" && existing.decidedAt && Date.now() - existing.decidedAt.getTime() < 30 * 86_400_000) {
    throw new ApiError(409, "You can apply again 30 days after a decision.", "too_soon");
  }
  const input = await ctx.body(leadApplicationSchema);
  const phone = normalizePhone(input.phone);
  if (!phone) throw Object.assign(badRequest("Enter a valid phone number."), { fields: { phone: "Enter a valid phone number." } });
  if (!(await assertOwnUpload(actor.id, input.idDocumentUploadId, "leadIdDocument"))) throw badRequest("Upload your ID document again.");
  if (!(await assertOwnUpload(actor.id, input.proofUploadId, "proofOfWork"))) throw badRequest("Upload your proof of work again.");

  const now = new Date();
  const fields = {
    career: input.career,
    workplace: input.workplace,
    city: input.city,
    yearsExperience: input.yearsExperience,
    bio: input.bio,
    phoneEnc: seal(phone),
    idDocumentUploadId: input.idDocumentUploadId,
    proofUploadId: input.proofUploadId,
    wantsTeens: input.wantsTeens,
    status: "pending" as const,
    updatedAt: now,
  };
  const apps = await C.leadApps();
  let id: string;
  if (existing?.status === "info_requested") {
    id = existing._id;
    await apps.updateOne({ _id: id }, { $set: fields });
  } else {
    id = randomUUID();
    await apps.insertOne({ _id: id, userId: actor.id, ...fields, teensApproved: false, decidedBy: null, decidedAt: null, createdAt: now });
  }
  await (await C.users()).updateOne({ _id: actor.id }, { $set: { phoneEnc: fields.phoneEnc, phoneIndex: lookupIndex(phone), updatedAt: now } });
  await audit({ actorId: actor.id, action: "lead.applied", targetType: "lead_application", targetId: id });
  return ok({ ok: true, applicationId: id, message: "Application sent. We usually reply within 5 working days. Meanwhile you can prepare your listing." }, 201);
});
