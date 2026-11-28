import "server-only";
import { C } from "./db";

/** First names (and optionally emails) for a set of user ids, for admin tables. */
export async function peopleById(ids: (string | null | undefined)[], withEmail = false) {
  const unique = [...new Set(ids.filter((x): x is string => !!x))];
  if (!unique.length) return new Map<string, { firstName: string; email?: string; ageBand: string }>();
  const rows = await (await C.users()).find({ _id: { $in: unique } }, { projection: { firstName: 1, ageBand: 1, ...(withEmail ? { email: 1 } : {}) } }).toArray();
  return new Map(rows.map((u) => [u._id, { firstName: u.firstName, email: withEmail ? u.email : undefined, ageBand: u.ageBand }]));
}

export function when(d: Date | null | undefined): string {
  if (!d) return "";
  return new Intl.DateTimeFormat("en-NG", { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Lagos" }).format(d);
}

/** datetime-local value in Lagos time, for admin forms. */
export function localInput(d: Date): string {
  return new Date(d.getTime() + 3_600_000).toISOString().slice(0, 16);
}
