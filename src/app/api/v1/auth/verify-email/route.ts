import { z } from "zod";
import { api, ApiError } from "@/lib/server/http";
import { C } from "@/lib/server/db";
import { checkCode, signIn } from "@/lib/server/auth";
import { startConsent } from "@/lib/server/consent";
import { unseal } from "@/lib/server/crypto";

const schema = z.object({
  email: z.string().trim().toLowerCase().email().max(254),
  code: z.string().regex(/^\d{6}$/),
  client: z.enum(["web", "mobile"]).default("web"),
});

export const POST = api({ auth: "none", rate: "otp" }, async (ctx) => {
  const input = await ctx.body(schema);
  const users = await C.users();
  const user = await users.findOne({ email: input.email });
  // Same error whether the account exists or not.
  if (!user || user.emailVerifiedAt) throw new ApiError(400, "That code isn't right.", "code_wrong");
  await checkCode(user._id, "verify_email", input.code);
  const now = new Date();
  await users.updateOne({ _id: user._id }, { $set: { emailVerifiedAt: now, updatedAt: now } });
  user.emailVerifiedAt = now;

  if (user.ageBand === "15-17" && user.guardianPhoneEnc && !user.guardianVerifiedAt) {
    await startConsent({
      kind: "account",
      bookingId: null,
      childUserId: user._id,
      childFirstName: user.firstName,
      guardianPhoneE164: unseal(user.guardianPhoneEnc),
      messageIntro: `${user.firstName} has created a Shadowday account and listed you as their parent or guardian.`,
    });
  }
  return signIn(user, input.client, ctx.req.headers.get("user-agent") ?? "", { ok: true }, ctx.ip);
});
