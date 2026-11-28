import { api, ok, forbidden } from "@/lib/server/http";
import { earningsFor } from "@/lib/server/payouts";

// A Lead's earnings: upcoming, waiting for the 7-day window, ready for the
// next payout, and payouts already sent.
export const GET = api({ auth: "required", rate: "read" }, async (ctx) => {
  if (!ctx.actor!.roles.includes("lead")) throw forbidden();
  return ok(await earningsFor(ctx.actor!.id));
});
