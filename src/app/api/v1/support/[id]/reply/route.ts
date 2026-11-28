import { api, ok, notFound } from "@/lib/server/http";
import { C } from "@/lib/server/db";
import { supportReplySchema } from "@/lib/validation";
import { uuidParam } from "@/lib/server/features";

// The person who opened a support request adds a reply (signed in, own tickets only).
export const POST = api({ auth: "required", rate: "write" }, async (ctx) => {
  const id = uuidParam(ctx.params.id);
  const { message } = await ctx.body(supportReplySchema);
  const now = new Date();
  const res = await (await C.support()).updateOne(
    { _id: id, userId: ctx.actor!.id },
    { $push: { messages: { from: "user", staffId: null, body: message, at: now } }, $set: { status: "open", updatedAt: now } },
  );
  if (res.matchedCount === 0) throw notFound();
  return ok({ ok: true });
});
