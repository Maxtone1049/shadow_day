import { randomUUID } from "node:crypto";
import { getSettings } from "@/lib/server/settings";
import { api, ok, badRequest, ApiError } from "@/lib/server/http";
import { C, type UserDoc } from "@/lib/server/db";
import { signupSchema } from "@/lib/validation";
import { hashPassword, checkPasswordPolicy } from "@/lib/core/password";
import { normalizePhone } from "@/lib/core/phone";
import { seal } from "@/lib/server/crypto";
import { issueCode } from "@/lib/server/auth";
import { sendEmail } from "@/lib/server/mailer";
import { env } from "@/lib/server/env";

// Always answers the same way, whether or not the email already has an
// account, so attackers can't use sign-up to discover who uses Shadowday.
const GENERIC = { ok: true, next: "verify_email", message: "Check your email for a 6-digit code." };

export const POST = api({ auth: "none", rate: "signup" }, async (ctx) => {
  if ((await getSettings()).signupsPaused) throw new ApiError(503, "New sign-ups are paused for a short while. Please try again later.", "signups_paused");
  const input = await ctx.body(signupSchema);
  const policy = checkPasswordPolicy(input.password, [input.firstName, input.email.split("@")[0]]);
  if (policy) throw Object.assign(badRequest(policy), { fields: { password: policy } });

  let guardianPhone: string | null = null;
  if (input.ageBand === "15-17") {
    guardianPhone = normalizePhone(input.guardianPhone ?? "");
    if (!guardianPhone) throw Object.assign(badRequest("Enter a valid phone number."), { fields: { guardianPhone: "Enter a valid phone number." } });
  }

  const users = await C.users();
  const existing = await users.findOne({ email: input.email }, { projection: { _id: 1 } });
  if (existing) {
    await sendEmail({
      to: input.email,
      subject: "You already have a Shadowday account",
      paragraphs: ["Someone tried to create a Shadowday account with this email. If it was you, sign in instead. If it wasn't, you can ignore this email."],
      button: { label: "Sign in", url: `${env().APP_ORIGIN}/login` },
      kind: "transactional",
      userId: existing._id,
    });
    return ok(GENERIC);
  }

  const now = new Date();
  const user: UserDoc = {
    _id: randomUUID(),
    email: input.email,
    emailVerifiedAt: null,
    passwordHash: await hashPassword(input.password),
    firstName: input.firstName,
    ageBand: input.ageBand,
    roles: ["guest"],
    orgId: null,
    orgRole: null,
    phoneEnc: null,
    phoneIndex: null,
    guardianUserId: null,
    guardianPhoneEnc: guardianPhone ? seal(guardianPhone) : null,
    guardianVerifiedAt: null,
    verificationLevel: "basic",
    guardianLevel: "none",
    // Marketing is opt-in, never for under 18s, and the time of consent is recorded.
    marketingOptIn: input.ageBand === "18+" && input.marketingOptIn,
    marketingOptInAt: input.ageBand === "18+" && input.marketingOptIn ? now : null,
    totpSecret: null,
    totpLastCounter: -1,
    suspendedAt: null,
    deletionRequestedAt: null,
    createdAt: now,
    updatedAt: now,
  };
  await users.insertOne(user);

  const code = await issueCode(user._id, "verify_email");
  await sendEmail({
    to: user.email,
    subject: `${code} is your Shadowday code`,
    paragraphs: [`Hi ${user.firstName}, your verification code is ${code}. It expires in 15 minutes.`, "If you didn't sign up, ignore this email."],
    kind: "transactional",
    userId: user._id,
  });
  return ok(GENERIC);
});
