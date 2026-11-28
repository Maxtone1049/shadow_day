import { api, ok } from "@/lib/server/http";
import { listBanks } from "@/lib/server/paystack";

// Nigerian banks for the payout form (from Paystack, cached for a day).
export const GET = api({ auth: "required", rate: "read" }, async () => ok({ items: await listBanks() }));
