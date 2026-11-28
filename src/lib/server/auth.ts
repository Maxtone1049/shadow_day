import "server-only";
import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { C, type UserDoc } from "./db";
import { createSession, sessionCookieName, sessionCookieOptions } from "./session";
import { numericCode, sha256, safeEqual } from "@/lib/core/tokens";
import { ApiError } from "./http";
import { verificationLevelOf, guardianLevelOf } from "@/lib/core/eligibility";

/**
 * Signs a user in. Web: the session token goes into an httpOnly cookie and is
 * NOT included in the response body. Mobile: the token is returned once in the
 * body so the app can put it in the phone's secure keystore.
 */
export async function signIn(user: UserDoc, client: "web" | "mobile", userAgent: string, body: Record<string, unknown>, ip?: string) {
  const { token, maxAgeSeconds } = await createSession(user, client, userAgent, false, ip);
  const isAdmin = user.roles.some((r) => r.startsWith("admin_") || r === "super_admin");
  const payload = { ...body, mfaRequired: isAdmin, user: publicUser(user) };
  if (client === "mobile") {
    return NextResponse.json({ ...payload, sessionToken: token }, { headers: { "Cache-Control": "no-store" } });
  }
  const res = NextResponse.json(payload, { headers: { "Cache-Control": "no-store" } });
  res.cookies.set(sessionCookieName(), token, sessionCookieOptions(maxAgeSeconds));
  return res;
}

export function publicUser(u: UserDoc) {
  return {
    id: u._id,
    firstName: u.firstName,
    email: u.email,
    ageBand: u.ageBand,
    roles: u.roles,
    orgId: u.orgId,
    orgRole: u.orgRole,
    emailVerified: !!u.emailVerifiedAt,
    guardianApproved: u.ageBand === "18+" || !!u.guardianVerifiedAt,
    verificationLevel: verificationLevelOf(u),
    guardianLevel: guardianLevelOf(u),
    marketingOptIn: u.marketingOptIn,
  };
}

/** Creates a 6-digit code (stored hashed, 15 minutes, 5 attempts). */
export async function issueCode(userId: string, purpose: "verify_email" | "delete_account"): Promise<string> {
  const code = numericCode(6);
  const codes = await C.codes();
  await codes.deleteMany({ userId, purpose });
  await codes.insertOne({ _id: randomUUID(), userId, purpose, codeHash: sha256(code), attempts: 0, expiresAt: new Date(Date.now() + 15 * 60_000) });
  return code;
}

export async function checkCode(userId: string, purpose: "verify_email" | "delete_account", code: string): Promise<void> {
  const codes = await C.codes();
  const doc = await codes.findOne({ userId, purpose });
  if (!doc || doc.expiresAt.getTime() < Date.now()) throw new ApiError(400, "This code has expired. Request a new one.", "code_expired");
  if (doc.attempts >= 5) {
    await codes.deleteOne({ _id: doc._id });
    throw new ApiError(400, "Too many wrong attempts. Request a new code.", "code_locked");
  }
  if (!safeEqual(doc.codeHash, sha256(code))) {
    await codes.updateOne({ _id: doc._id }, { $inc: { attempts: 1 } });
    throw new ApiError(400, "That code isn't right.", "code_wrong");
  }
  await codes.deleteOne({ _id: doc._id });
}
