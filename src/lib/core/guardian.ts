// Guardian and adult ID-check rules. Pure: no I/O, unit-tested in
// tests/platform.test.ts. The provider gives yes/no answers; these rules turn
// them into a status and decide when Shadowday staff must video-call.

export type RiskFlag =
  | "nin_many_children" // one NIN guarding more than 2 children
  | "phone_many_children" // one guardian phone guarding more than 2 children
  | "guardian_phone_is_teen_phone"
  | "same_device_as_teen" // guardian and teen on the same device and network within 10 minutes
  | "name_mismatch"
  | "name_differs_from_consent" // first name differs from the one given when approving by SMS
  | "phone_mismatch" // NIN-registered phone isn't the phone that approved by SMS
  | "liveness_failed";

/** More than this many children per NIN or phone needs a staff check. */
export const MAX_CHILDREN_PER_GUARDIAN = 2;

export function guardianRiskFlags(input: {
  childrenForNin: number; // distinct children (including this one) guarded by the same NIN
  childrenForPhone: number; // distinct children (including this one) guarded by the same phone
  guardianPhoneIsTeenPhone: boolean;
  sameDeviceAsTeen: boolean;
  nameMatch: boolean;
  nameMatchesConsent: boolean;
  phoneMatch: boolean;
  livenessPassed: boolean;
}): RiskFlag[] {
  const flags: RiskFlag[] = [];
  if (input.childrenForNin > MAX_CHILDREN_PER_GUARDIAN) flags.push("nin_many_children");
  if (input.childrenForPhone > MAX_CHILDREN_PER_GUARDIAN) flags.push("phone_many_children");
  if (input.guardianPhoneIsTeenPhone) flags.push("guardian_phone_is_teen_phone");
  if (input.sameDeviceAsTeen) flags.push("same_device_as_teen");
  if (!input.nameMatch) flags.push("name_mismatch");
  if (!input.nameMatchesConsent) flags.push("name_differs_from_consent");
  if (!input.phoneMatch) flags.push("phone_mismatch");
  if (!input.livenessPassed) flags.push("liveness_failed");
  return flags;
}

export type GuardianOutcome = {
  status: "verified" | "pending" | "failed";
  videoCallStatus: "not_required" | "required";
};

/**
 * - Failed liveness: failed. The guardian must redo the check; staff can't override it.
 * - Any other flag: pending, and staff must video-call before anything unlocks.
 * - No flags: verified.
 * Any flag at all sets videoCallStatus = "required".
 */
export function guardianOutcome(flags: readonly RiskFlag[]): GuardianOutcome {
  const videoCallStatus = flags.length ? "required" : "not_required";
  if (flags.includes("liveness_failed")) return { status: "failed", videoCallStatus };
  if (flags.length) return { status: "pending", videoCallStatus };
  return { status: "verified", videoCallStatus };
}

/** Staff can pass a call only for a check that isn't failed or revoked. */
export function canStaffPassCall(v: { status: string; livenessPassed: boolean }): boolean {
  return v.livenessPassed && (v.status === "pending" || v.status === "verified");
}

/** Adults: verified only when the name matches and the selfie check passed. */
export function adultOutcome(r: { nameMatch: boolean; livenessPassed: boolean; faceMatch: boolean }): "verified" | "failed" {
  return r.nameMatch && r.livenessPassed && r.faceMatch ? "verified" : "failed";
}

/** Loose first-name comparison: case, accents, spaces and hyphens ignored. */
export function sameFirstName(a: string | null | undefined, b: string | null | undefined): boolean {
  const n = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z]/g, "");
  if (!a || !b) return false;
  return n(a) === n(b);
}

/** First three octets of an IPv4 address (the /24 network), or the first four groups of IPv6. */
export function networkPrefix(ip: string): string {
  const v4 = ip.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.\d{1,3}$/);
  if (v4) return `${v4[1]}.${v4[2]}.${v4[3]}`;
  return ip.toLowerCase().split(":").slice(0, 4).join(":");
}

/** The string that is hashed (keyed) to compare devices: user agent + network. */
export function deviceKey(userAgent: string, ip: string): string {
  return `${userAgent.slice(0, 200)}|${networkPrefix(ip)}`;
}
