import "server-only";
import { randomBytes } from "node:crypto";
import { C, type BookingDoc } from "./db";
import { bookingsRepo } from "./repo";
import { sendEmail } from "./mailer";
import { env } from "./env";
import { checkRate } from "@/lib/core/ratelimit";
import { rateStore } from "./ratelimit-store";
import { notFound } from "./http";
import type { Actor } from "@/lib/core/rbac";
import { z } from "zod";

/** Short human reference such as SUP-7K3P9Q (no look-alike characters). */
export function shortRef(prefix: string): string {
  const alphabet = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
  const bytes = randomBytes(6);
  return `${prefix}-${[...bytes].map((b) => alphabet[b % alphabet.length]).join("")}`;
}

export function uuidParam(raw: string | undefined): string {
  const p = z.string().uuid().safeParse(raw);
  if (!p.success) throw notFound();
  return p.data;
}

export type BookingSide = "guest" | "guardian" | "lead" | "org" | "admin";

/** Loads a booking through the record-level scope and says which side the person is on. */
export async function bookingForActor(actor: Actor, id: string): Promise<{ b: BookingDoc; side: BookingSide }> {
  const b = await bookingsRepo.get(actor, id);
  const side: BookingSide =
    b.guestUserId === actor.id ? "guest"
    : b.guardianUserId === actor.id ? "guardian"
    : b.leadUserId === actor.id ? "lead"
    : actor.orgId && b.orgId === actor.orgId ? "org"
    : "admin";
  return { b, side };
}

export function participantIds(b: BookingDoc): string[] {
  return [b.guestUserId, b.guardianUserId, b.leadUserId, b.orgId ? `org:${b.orgId}` : null].filter((x): x is string => !!x);
}

/**
 * Emails a person that something needs their attention, without the content
 * (messages stay inside Shadowday). At most one email per topic per hour.
 */
export async function nudge(userId: string | null, topic: string, subject: string, line: string, path: string) {
  if (!userId) return;
  const r = await checkRate(rateStore, `nudge:${topic}:${userId}`, { limit: 1, windowMs: 60 * 60_000 });
  if (!r.allowed) return;
  const user = await (await C.users()).findOne({ _id: userId }, { projection: { email: 1, deletionRequestedAt: 1, suspendedAt: 1 } });
  if (!user || user.deletionRequestedAt || user.suspendedAt) return;
  await sendEmail({ to: user.email, subject, paragraphs: [line], button: { label: "Open Shadowday", url: `${env().APP_ORIGIN}${path}` }, kind: "transactional", userId });
}
