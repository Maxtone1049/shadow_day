import { api, ok } from "@/lib/server/http";
import { createPayoutBatch } from "@/lib/server/payouts";

// Prepare this week's payouts. Each one then needs approval by a different admin.
export const POST = api({ auth: "required", permission: "finance:manage", rate: "write" }, async (ctx) => ok({ ok: true, ...(await createPayoutBatch(ctx.actor!.id)) }));
