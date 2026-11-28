import { NextResponse } from "next/server";
import { closeAccount } from "@/lib/server/cancellation";
import { z } from "zod";
import { api, ok } from "@/lib/server/http";
import { C } from "@/lib/server/db";
import { issueCode, checkCode } from "@/lib/server/auth";
import { sendEmail } from "@/lib/server/mailer";
import { sessionCookieName } from "@/lib/server/session";

// In-app account deletion (required by Apple and Google, and a right under data
// protection law). Step 1 sends a code to the account email. Step 2 confirms.
// The account is closed straight away and erased after 30 days (see
// scripts/purge-deleted.mjs). Payment records are kept only as long as tax law
// requires, with the person's name removed.

export const PUT = api({ auth: "required", rate: "otp" }, async (ctx) => {
  const user = await (await C.users()).findOne({ _id: ctx.actor!.id });
  if (!user) return ok({ ok: true });
  const code = await issueCode(user._id, "delete_account");
  await sendEmail({
    to: user.email,
    subject: "Confirm deleting your Shadowday account",
    paragraphs: [`Your code to delete your account is ${code}. It expires in 15 minutes.`, "If you didn't ask for this, change your password."],
    kind: "transactional",
    userId: user._id,
  });
  return ok({ ok: true, message: "We've emailed you a code." });
});

const confirmSchema = z.object({ code: z.string().regex(/^\d{6}$/) });

export const POST = api({ auth: "required", rate: "otp" }, async (ctx) => {
  const { code } = await ctx.body(confirmSchema);
  const userId = ctx.actor!.id;
  await checkCode(userId, "delete_account", code);
  await closeAccount(userId, "account");
  const res = NextResponse.json({ ok: true, message: "Your account is closed and will be erased in 30 days." });
  res.cookies.set(sessionCookieName(), "", { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 0 });
  return res;
});
