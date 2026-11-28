import { randomUUID } from "node:crypto";
import { api, ok } from "@/lib/server/http";
import { C } from "@/lib/server/db";
import { z } from "zod";
import { campaignSchema } from "@/lib/validation";

// The admin form sends paragraphs as p1..p3; the API also accepts paragraphs[].
const formSchema = z.object({ subject: z.string(), audience: z.string(), p1: z.string().optional(), p2: z.string().optional(), p3: z.string().optional(), paragraphs: z.array(z.string()).optional() })
  .transform((v) => ({ subject: v.subject, audience: v.audience, paragraphs: v.paragraphs ?? [v.p1, v.p2, v.p3].map((x) => (x ?? "").trim()).filter(Boolean) }))
  .pipe(campaignSchema);
import { audit } from "@/lib/server/audit";

// Draft a marketing email. Only adults who opted in ever receive it; every
// email carries a one-click unsubscribe link (added by the mailer).
export const POST = api({ auth: "required", permission: "comms:manage", rate: "write" }, async (ctx) => {
  const input = await ctx.body(formSchema);
  const id = randomUUID();
  await (await C.campaigns()).insertOne({ _id: id, ...input, status: "draft", lastUserId: null, sentCount: 0, createdBy: ctx.actor!.id, createdAt: new Date(), sentAt: null });
  await audit({ actorId: ctx.actor!.id, action: "campaign.created", targetType: "campaign", targetId: id });
  return ok({ ok: true, campaignId: id }, 201);
});
