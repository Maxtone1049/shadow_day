import "server-only";
import { randomUUID } from "node:crypto";
import { C } from "./db";
import { redact } from "@/lib/core/redact";

// Append-only record of sensitive actions: admin decisions, viewing a minor's
// account, refunds, suspensions, data exports and deletions. The application's
// database user has insert-only rights on this collection (see db-setup).
export async function audit(input: {
  actorId: string | null;
  action: string;
  targetType: string;
  targetId?: string | null;
  reason?: string | null;
  meta?: Record<string, unknown>;
}) {
  await (await C.audit()).insertOne({
    _id: randomUUID(),
    at: new Date(),
    actorId: input.actorId,
    action: input.action,
    targetType: input.targetType,
    targetId: input.targetId ?? null,
    reason: input.reason ?? null,
    meta: (redact(input.meta ?? {}) as Record<string, unknown>) ?? {},
  });
}
