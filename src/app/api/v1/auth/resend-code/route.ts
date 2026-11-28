import { z } from "zod";
import { api, ok } from "@/lib/server/http";
import { C } from "@/lib/server/db";
import { issueCode } from "@/lib/server/auth";
import { sendEmail } from "@/lib/server/mailer";

const schema = z.object({ email: z.string().trim().toLowerCase().email().max(254) });

export const POST = api({ auth: "none", rate: "otp" }, async (ctx) => {
  const { email } = await ctx.body(schema);
  const user = await (await C.users()).findOne({ email });
  if (user && !user.emailVerifiedAt) {
    const code = await issueCode(user._id, "verify_email");
    await sendEmail({
      to: user.email,
      subject: `${code} is your Shadowday code`,
      paragraphs: [`Your verification code is ${code}. It expires in 15 minutes.`],
      kind: "transactional",
      userId: user._id,
    });
  }
  return ok({ ok: true, message: "If that email needs verifying, we've sent a new code." });
});
