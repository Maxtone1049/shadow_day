import { api, ok } from "@/lib/server/http";
import { C } from "@/lib/server/db";
import { numericCode, sha256 } from "@/lib/core/tokens";
import { unseal } from "@/lib/server/crypto";
import { sendSms } from "@/lib/server/sms";
import { loadConsent } from "@/lib/server/consent";

// Sends a one-time code to the guardian's phone (the number the child gave),
// proving the person signing controls it.
export const POST = api({ auth: "none", rate: "otp" }, async (ctx) => {
  const consent = await loadConsent(ctx.params.token);
  // After the account is approved, a fresh code is needed to start the guardian ID check.
  if (consent.signedAt && consent.kind !== "account") return ok({ ok: true, alreadySigned: true });
  const code = numericCode(6);
  await (await C.consents()).updateOne(
    { _id: consent._id },
    { $set: { otpHash: sha256(code), otpExpiresAt: new Date(Date.now() + 10 * 60_000), otpAttempts: 0 } },
  );
  await sendSms(unseal(consent.guardianPhoneEnc), `Shadowday: your consent code is ${code}. It expires in 10 minutes.`);
  return ok({ ok: true });
});
