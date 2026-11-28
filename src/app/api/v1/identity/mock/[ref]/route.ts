import { api, ok, notFound } from "@/lib/server/http";
import { finalizeIdCheck, isMockProvider } from "@/lib/server/identity";

// Staging only: stands in for the provider finishing its selfie check and
// calling our webhook. Returns 404 anywhere the mock provider isn't active.
export const POST = api({ auth: "none", rate: "otp" }, async (ctx) => {
  if (!isMockProvider()) throw notFound();
  const ref = String(ctx.params.ref ?? "");
  if (!/^mock-[0-9a-f-]{36}-[0-3]$/.test(ref)) throw notFound();
  await finalizeIdCheck(ref);
  return ok({ ok: true });
});
