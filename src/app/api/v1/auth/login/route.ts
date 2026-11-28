import { api, ApiError } from "@/lib/server/http";
import { C } from "@/lib/server/db";
import { loginSchema } from "@/lib/validation";
import { verifyPassword, DUMMY_HASH, needsRehash, hashPassword } from "@/lib/core/password";
import { signIn } from "@/lib/server/auth";
import { audit } from "@/lib/server/audit";
import { checkRate, RULES } from "@/lib/core/ratelimit";
import { rateStore } from "@/lib/server/ratelimit-store";
import { sha256 } from "@/lib/core/tokens";

const WRONG = new ApiError(401, "Email or password is incorrect.", "bad_credentials");

export const POST = api({ auth: "none", rate: "login" }, async (ctx) => {
  const input = await ctx.body(loginSchema);
  // Also limit attempts per account, so attacks spread over many IPs are slowed too.
  const perAccount = await checkRate(rateStore, `login-acct:${sha256(input.email)}`, { limit: 10, windowMs: RULES.login.windowMs });
  if (!perAccount.allowed) throw new ApiError(429, "Too many attempts. Please wait 15 minutes.", "rate_limited");
  const users = await C.users();
  const user = await users.findOne({ email: input.email });
  // Compare against a dummy hash when the account doesn't exist, so the
  // response takes the same time either way.
  const valid = await verifyPassword(input.password, user?.passwordHash ?? DUMMY_HASH);
  if (!user || !valid) throw WRONG;
  if (user.suspendedAt) throw new ApiError(403, "This account is suspended. Contact support.", "suspended");
  if (user.deletionRequestedAt) throw new ApiError(403, "This account is scheduled for deletion. Contact support to cancel.", "deleting");
  if (!user.emailVerifiedAt) throw new ApiError(403, "Please verify your email first.", "email_unverified");
  if (needsRehash(user.passwordHash)) {
    await users.updateOne({ _id: user._id }, { $set: { passwordHash: await hashPassword(input.password) } });
  }
  const isAdmin = user.roles.some((r) => r.startsWith("admin_") || r === "super_admin");
  if (isAdmin) await audit({ actorId: user._id, action: "admin.login", targetType: "user", targetId: user._id, meta: { ip: ctx.ip } });
  return signIn(user, input.client, ctx.req.headers.get("user-agent") ?? "", { ok: true }, ctx.ip);
});
