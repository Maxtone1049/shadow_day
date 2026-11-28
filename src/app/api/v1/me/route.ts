import { z } from "zod";
import { api, ok, badRequest } from "@/lib/server/http";
import { C } from "@/lib/server/db";
import { publicUser } from "@/lib/server/auth";

export const GET = api({ auth: "required", rate: "read" }, async (ctx) => {
  const user = await (await C.users()).findOne({ _id: ctx.actor!.id });
  return ok({ user: user ? publicUser(user) : null });
});

// Only email preferences can be changed here. Roles, organisation and other
// sensitive fields can never be set by the user (no mass assignment).
const patchSchema = z.object({ marketingOptIn: z.boolean() }).strict();

export const PATCH = api({ auth: "required", rate: "write" }, async (ctx) => {
  const { marketingOptIn } = await ctx.body(patchSchema);
  const users = await C.users();
  const user = await users.findOne({ _id: ctx.actor!.id });
  if (!user) throw badRequest("Account not found.");
  if (marketingOptIn && user.ageBand !== "18+") throw badRequest("We don't send marketing to under 18s.");
  await users.updateOne(
    { _id: user._id },
    { $set: { marketingOptIn, marketingOptInAt: marketingOptIn ? new Date() : null, updatedAt: new Date() } },
  );
  return ok({ ok: true });
});
