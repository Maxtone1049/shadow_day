import "server-only";
import { cookies, headers } from "next/headers";
import { redirect, notFound } from "next/navigation";
import { resolveSession, actorFrom, sessionCookieName, needsMfa } from "./session";
import { can, isAdmin, type Actor, type Permission } from "@/lib/core/rbac";
import type { UserDoc } from "./db";

export async function currentSession(): Promise<{ actor: Actor; user: UserDoc } | null> {
  const token = (await cookies()).get(sessionCookieName())?.value;
  const resolved = await resolveSession(token);
  if (!resolved) return null;
  return { actor: actorFrom(resolved.user, resolved.session), user: resolved.user };
}

/** The CSP nonce for this request (set by middleware), for inline JSON-LD scripts. */
export async function cspNonce(): Promise<string | undefined> {
  return (await headers()).get("x-nonce") ?? undefined;
}

/**
 * Server-side guard for protected pages. Use at the top of every page under
 * /account, /lead, /org and /admin. Unknown users go to sign-in; signed-in
 * users without the right role get a 404 (we don't reveal admin pages exist).
 */
export async function requirePage(opts: { admin?: Permission; org?: boolean; lead?: boolean; next: string }) {
  const s = await currentSession();
  if (!s) redirect(`/login?next=${encodeURIComponent(opts.next)}`);
  const { actor } = s;
  if (opts.admin) {
    if (!isAdmin(actor)) notFound();
    if (needsMfa(actor)) redirect(`/admin/verify?next=${encodeURIComponent(opts.next)}`);
    if (!can(actor, opts.admin)) notFound();
  }
  if (opts.org && !(actor.orgId && actor.orgRole)) notFound();
  if (opts.lead && !actor.roles.includes("lead")) notFound();
  return s;
}
