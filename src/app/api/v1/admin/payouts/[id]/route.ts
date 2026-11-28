import { z } from "zod";
import { api, ok, notFound, ApiError } from "@/lib/server/http";
import { C } from "@/lib/server/db";
import { uuidParam } from "@/lib/server/features";
import { canApprovePayout } from "@/lib/core/platform";
import { decidePayout } from "@/lib/server/payouts";

const schema = z.object({ action: z.enum(["approve", "reject"]), reason: z.string().trim().min(3).max(500) });

// Four-eyes rule: the admin who prepared a payout can't approve it.
export const POST = api({ auth: "required", permission: "payout:approve", rate: "write" }, async (ctx) => {
  const id = uuidParam(ctx.params.id);
  const { action, reason } = await ctx.body(schema);
  const p = await (await C.payouts()).findOne({ _id: id });
  if (!p) throw notFound();
  if (p.status !== "pending_approval") throw new ApiError(409, "This payout has already been decided.", "decided");
  if (action === "approve" && !canApprovePayout(p.createdBy, ctx.actor!.id)) throw new ApiError(403, "A different admin must approve a payout you prepared.", "four_eyes");
  if (action === "approve") {
    // Account-takeover guard: never pay to bank details changed in the last 48 hours.
    const account = await (await C.payoutAccounts()).findOne({ _id: p.leadUserId });
    if (account && Date.now() - account.updatedAt.getTime() < 48 * 3_600_000) {
      throw new ApiError(409, "The Lead's bank account changed in the last 48 hours. Confirm with them by phone and approve after the 48 hours.", "account_recently_changed");
    }
  }
  return ok({ ok: true, ...(await decidePayout(p, ctx.actor!.id, action, reason)) });
});
