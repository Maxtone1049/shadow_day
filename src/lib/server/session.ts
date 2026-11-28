import "server-only";
import { C, type SessionDoc, type UserDoc } from "./db";
import { randomToken, sha256 } from "@/lib/core/tokens";
import type { Actor, Role } from "@/lib/core/rbac";
import { isAdmin } from "@/lib/core/rbac";
import { deviceKey } from "@/lib/core/guardian";
import { lookupIndex } from "./crypto";

// Sessions are opaque random tokens. Only their SHA-256 hash is stored, so a
// database leak does not leak working sessions. Web browsers get the token in
// an httpOnly, Secure, SameSite cookie (JavaScript can't read it, so it never
// touches localStorage). The mobile app keeps it in the phone's encrypted
// keystore and sends it as a Bearer token.

const DAY = 86_400_000;
const LIFETIME = { web: 30 * DAY, mobile: 60 * DAY, admin: 8 * 3_600_000 };
const IDLE = { web: 7 * DAY, mobile: 30 * DAY, admin: 30 * 60_000 };

export function sessionCookieName(): string {
  return process.env.NODE_ENV === "production" ? "__Host-sd_session" : "sd_session";
}

export function sessionCookieOptions(maxAgeSeconds: number) {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    maxAge: maxAgeSeconds,
  };
}

export async function createSession(user: UserDoc, client: "web" | "mobile", userAgent: string, mfaVerified = false, ip?: string) {
  const token = randomToken(32);
  const admin = user.roles.some((r) => r.startsWith("admin_") || r === "super_admin");
  const life = admin ? LIFETIME.admin : LIFETIME[client];
  const now = new Date();
  const doc: SessionDoc = {
    _id: sha256(token),
    userId: user._id,
    client,
    mfaVerified,
    createdAt: now,
    lastSeenAt: now,
    expiresAt: new Date(now.getTime() + life),
    userAgent: userAgent.slice(0, 200),
    // Only a keyed hash, used to spot a teen and "guardian" on the same device.
    ...(ip ? { deviceFp: lookupIndex(deviceKey(userAgent, ip)) } : {}),
  };
  await (await C.sessions()).insertOne(doc);
  return { token, maxAgeSeconds: Math.floor(life / 1000) };
}

export async function resolveSession(token: string | null | undefined): Promise<{ session: SessionDoc; user: UserDoc } | null> {
  if (!token || token.length < 30 || token.length > 100) return null;
  const sessions = await C.sessions();
  const session = await sessions.findOne({ _id: sha256(token) });
  if (!session) return null;
  const now = Date.now();
  const users = await C.users();
  const user = await users.findOne({ _id: session.userId });
  if (!user || user.suspendedAt) {
    await sessions.deleteOne({ _id: session._id });
    return null;
  }
  const admin = user.roles.some((r) => r.startsWith("admin_") || r === "super_admin");
  const idle = admin ? IDLE.admin : IDLE[session.client];
  if (session.expiresAt.getTime() < now || session.lastSeenAt.getTime() + idle < now) {
    await sessions.deleteOne({ _id: session._id });
    return null;
  }
  if (now - session.lastSeenAt.getTime() > 60_000) {
    await sessions.updateOne({ _id: session._id }, { $set: { lastSeenAt: new Date(now) } });
  }
  return { session, user };
}

export async function markMfaVerified(token: string) {
  await (await C.sessions()).updateOne({ _id: sha256(token) }, { $set: { mfaVerified: true } });
}

export async function destroySession(token: string) {
  await (await C.sessions()).deleteOne({ _id: sha256(token) });
}

/** Signs out everywhere, for example after a password change or suspension. */
export async function destroyAllSessions(userId: string) {
  await (await C.sessions()).deleteMany({ userId });
}

export function actorFrom(user: UserDoc, session: SessionDoc): Actor {
  const actor: Actor = {
    id: user._id,
    roles: user.roles as Role[],
    orgId: user.orgId,
    orgRole: user.orgRole,
    mfaVerified: session.mfaVerified,
    emailVerified: !!user.emailVerifiedAt,
    suspended: !!user.suspendedAt,
  };
  return actor;
}

export function needsMfa(actor: Actor): boolean {
  return isAdmin(actor) && !actor.mfaVerified;
}
