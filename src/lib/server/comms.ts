import "server-only";

// Who can receive marketing: verified adults who opted in and aren't
// suspended or leaving. Under 18s are never included.
const base = { marketingOptIn: true, ageBand: "18+" as const, emailVerifiedAt: { $ne: null }, suspendedAt: null, deletionRequestedAt: null };
export const audiences = {
  adults_opted_in: base,
  leads_opted_in: { ...base, roles: "lead" },
} as const;
