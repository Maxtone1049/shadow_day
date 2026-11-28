import { api, ok } from "@/lib/server/http";
import { loadConsent, checkConsentOtp } from "@/lib/server/consent";
import { guardianIdCheckSchema } from "@/lib/validation";
import { startGuardianIdCheck } from "@/lib/server/identity";

// Guardian ID check, started from the SMS consent link after the account is
// approved. A fresh one-time code to the same phone is required again.
// Returns the provider's hosted selfie page; nothing sensitive is returned.
export const POST = api({ auth: "none", rate: "otp" }, async (ctx) => {
  const consent = await loadConsent(ctx.params.token);
  const input = await ctx.body(guardianIdCheckSchema);
  await checkConsentOtp(consent, input.code);
  const { sessionUrl } = await startGuardianIdCheck({
    consent,
    details: input,
    userAgent: ctx.req.headers.get("user-agent") ?? "",
    ip: ctx.ip,
  });
  return ok({ sessionUrl });
});
