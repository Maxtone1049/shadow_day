// Role-based access control and record-level scoping.
//
// MongoDB has no built-in row-level security, so every query that reads or
// changes user data goes through these scope functions. A scope is a MongoDB
// filter that limits results to the records this person is allowed to see.
// If a person has no right to a collection the scope is null and the
// repository refuses the query before it reaches the database.

export const ROLES = [
  "guest", "guardian", "lead",
  "org_admin", "org_teacher", "org_viewer",
  "admin_support", "admin_safety", "admin_finance", "admin_content", "admin_ops", "super_admin",
] as const;
export type Role = (typeof ROLES)[number];

export const PERMISSIONS = [
  "booking:read:any", "booking:refund", "booking:cancel:any",
  "user:read:any", "user:suspend", "user:export",
  "lead:approve", "lead:suspend",
  "org:verify", "org:read:any",
  "payout:read", "payout:approve",
  "finance:read", "finance:manage",
  "safety:manage", "claims:manage",
  "content:moderate", "drops:manage", "catalog:manage",
  "support:manage", "comms:manage",
  "seo:manage", "settings:manage", "team:manage", "audit:read",
] as const;
export type Permission = (typeof PERMISSIONS)[number];

const ADMIN_BASE: Permission[] = ["audit:read"];

const ROLE_PERMISSIONS: Record<Role, Permission[]> = {
  guest: [],
  guardian: [],
  lead: [],
  org_admin: [],
  org_teacher: [],
  org_viewer: [],
  admin_support: [...ADMIN_BASE, "booking:read:any", "user:read:any", "support:manage"],
  admin_safety: [...ADMIN_BASE, "booking:read:any", "user:read:any", "safety:manage", "claims:manage", "lead:suspend", "user:suspend"],
  admin_finance: [...ADMIN_BASE, "booking:read:any", "booking:refund", "payout:read", "payout:approve", "finance:read", "finance:manage", "org:read:any"],
  admin_content: [...ADMIN_BASE, "content:moderate", "drops:manage", "catalog:manage", "seo:manage", "comms:manage"],
  admin_ops: [...ADMIN_BASE, "booking:read:any", "booking:cancel:any", "user:read:any", "lead:approve", "org:verify", "org:read:any", "support:manage"],
  super_admin: [...PERMISSIONS],
};

export type Actor = {
  id: string;
  roles: Role[];
  orgId?: string | null;
  orgRole?: "org_admin" | "org_teacher" | "org_viewer" | null;
  mfaVerified?: boolean;
  emailVerified?: boolean;
  suspended?: boolean;
};

export function isAdmin(actor: Actor): boolean {
  return actor.roles.some((r) => r.startsWith("admin_") || r === "super_admin");
}

export function permissionsOf(actor: Actor): Set<Permission> {
  const set = new Set<Permission>();
  if (actor.suspended) return set;
  // Admin powers only count once the admin has passed two-step verification in this session.
  if (isAdmin(actor) && !actor.mfaVerified) return set;
  for (const r of actor.roles) for (const p of ROLE_PERMISSIONS[r] ?? []) set.add(p);
  return set;
}

export function can(actor: Actor | null, perm: Permission): boolean {
  return !!actor && permissionsOf(actor).has(perm);
}

export type Filter = Record<string, unknown>;

/** Which bookings this person may read. */
export function bookingScope(actor: Actor | null): Filter | null {
  if (!actor || actor.suspended) return null;
  if (can(actor, "booking:read:any")) return {};
  const or: Filter[] = [{ guestUserId: actor.id }, { guardianUserId: actor.id }];
  if (actor.roles.includes("lead")) or.push({ leadUserId: actor.id });
  if (actor.orgId && actor.orgRole) or.push({ orgId: actor.orgId });
  return { $or: or };
}

/** Which bookings this person may change (cancel, reschedule). Viewers can't. */
export function bookingWriteScope(actor: Actor | null): Filter | null {
  if (!actor || actor.suspended) return null;
  if (can(actor, "booking:cancel:any")) return {};
  const or: Filter[] = [{ guestUserId: actor.id }, { guardianUserId: actor.id }];
  if (actor.roles.includes("lead")) or.push({ leadUserId: actor.id });
  if (actor.orgId && (actor.orgRole === "org_admin" || actor.orgRole === "org_teacher")) or.push({ orgId: actor.orgId });
  return { $or: or };
}

/** Students and staff records belong to one organisation only. */
export function orgMemberScope(actor: Actor | null): Filter | null {
  if (!actor || actor.suspended) return null;
  if (can(actor, "org:read:any")) return {};
  if (actor.orgId && actor.orgRole) return { orgId: actor.orgId };
  return null;
}

/** Users can only read their own profile unless they are support/safety/ops admins. */
export function userScope(actor: Actor | null): Filter | null {
  if (!actor) return null;
  if (can(actor, "user:read:any")) return {};
  return { _id: actor.id };
}

/** Message threads: only the two parties of the booking (and safety admins). */
export function messageScope(actor: Actor | null): Filter | null {
  if (!actor || actor.suspended) return null;
  if (can(actor, "safety:manage")) return {};
  return { participantIds: actor.id };
}

/** Fields that are never returned to any client, whoever is asking. */
export const PRIVATE_USER_FIELDS = ["passwordHash", "totpSecret", "totpLastCounter", "phoneEnc", "phoneIndex", "guardianPhoneEnc", "resetTokenHash"] as const;

export function privateFieldsProjection(): Record<string, 0> {
  return Object.fromEntries(PRIVATE_USER_FIELDS.map((f) => [f, 0])) as Record<string, 0>;
}
