import { NextResponse } from "next/server";
import { z } from "zod";
import { api, ok } from "@/lib/server/http";
import { C } from "@/lib/server/db";
import { deletionRequestSchema } from "@/lib/validation";
import { signValue, verifySignedValue } from "@/lib/core/tokens";
import { env } from "@/lib/server/env";
import { sendEmail } from "@/lib/server/mailer";
import { closeAccount } from "@/lib/server/cancellation";

// Public data deletion request (for people who can't sign in, and the web link
// app stores ask for). We email a confirmation link to the account address so
// nobody can delete someone else's account. The reply is identical whether or
// not the email has an account.

export const POST = api({ auth: "none", rate: "publicForm" }, async (ctx) => {
  const { email } = await ctx.body(deletionRequestSchema);
  const user = await (await C.users()).findOne({ email });
  if (user && !user.deletionRequestedAt) {
    const token = signValue(env().SIGNING_SECRET, { uid: user._id, purpose: "delete" }, 60 * 60 * 24);
    await sendEmail({
      to: user.email,
      subject: "Confirm your data deletion request",
      paragraphs: ["We received a request to delete your Shadowday account and personal data.", "If this was you, confirm below within 24 hours. If not, ignore this email."],
      button: { label: "Confirm deletion", url: `${env().APP_ORIGIN}/api/v1/data-deletion?t=${encodeURIComponent(token)}` },
      kind: "transactional",
      userId: user._id,
    });
  }
  return ok({ ok: true, message: "If an account uses that email, we've sent a confirmation link." });
});

// The link in the email. GET only shows a confirmation page; the change happens
// after the person presses the button (so email scanners can't trigger it).
export const GET = api({ auth: "none", rate: "publicForm" }, async (ctx) => {
  const t = ctx.req.nextUrl.searchParams.get("t") ?? "";
  return NextResponse.redirect(new URL(`/legal/data-deletion/confirm?t=${encodeURIComponent(t)}`, env().APP_ORIGIN));
});

export const PATCH = api({ auth: "none", rate: "publicForm" }, async (ctx) => {
  const { t } = await ctx.body(z.object({ t: z.string().max(2048) }));
  const data = verifySignedValue<{ uid: string; purpose: string }>(env().SIGNING_SECRET, t);
  if (!data || data.purpose !== "delete") return ok({ ok: false, message: "This link has expired. Please send a new request." }, 400);
  await closeAccount(data.uid, "public_form");
  return ok({ ok: true, message: "Done. Your account is closed and your data will be erased within 30 days." });
});
