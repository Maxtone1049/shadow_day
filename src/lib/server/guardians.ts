import "server-only";
import { C, type OrgMemberDoc } from "./db";
import { ApiError, notFound } from "./http";
import { audit } from "./audit";
import { canStaffPassCall } from "@/lib/core/guardian";

/**
 * A teen's first in-person day needs a staff video call with the verified
 * guardian. After one checked-in in-person day, the call isn't asked again.
 */
export async function guardianCallDone(childUserId: string): Promise<boolean> {
  const passed = await (await C.guardianVerifications()).countDocuments({ childUserId, status: "verified", videoCallStatus: "passed" });
  if (passed > 0) return true;
  const priorDays = await (await C.bookings()).countDocuments({ guestUserId: childUserId, status: { $in: ["checked_in", "completed"] } });
  return priorDays > 0;
}

/** Staff record the outcome of the guardian video call. */
export async function decideGuardianCall(input: { verificationId: string; staffId: string; decision: "passed" | "failed"; reason: string }) {
  const gv = await C.guardianVerifications();
  const v = await gv.findOne({ _id: input.verificationId });
  if (!v) throw notFound();
  if (!v.checkedAt) throw new ApiError(409, "The ID check hasn't finished yet.", "not_ready");
  const now = new Date();
  const users = await C.users();
  if (input.decision === "passed") {
    if (!canStaffPassCall(v)) throw new ApiError(409, "This check failed or was revoked. The guardian needs to do the ID check again.", "not_allowed");
    await gv.updateOne({ _id: v._id }, { $set: { status: "verified", videoCallStatus: "passed", verifiedBy: input.staffId, decidedAt: now } });
    await users.updateOne({ _id: v.childUserId, ageBand: "15-17" }, { $set: { guardianLevel: "verified", updatedAt: now } });
  } else {
    await gv.updateOne({ _id: v._id }, { $set: { status: "failed", videoCallStatus: "failed", verifiedBy: input.staffId, decidedAt: now } });
    // Back to SMS-only: virtual days only until a new check passes.
    await users.updateOne({ _id: v.childUserId, guardianLevel: "verified" }, { $set: { guardianLevel: "sms_only", updatedAt: now } });
  }
  await audit({ actorId: input.staffId, action: `identity.guardian.call_${input.decision}`, targetType: "guardian_verification", targetId: v._id, reason: input.reason, meta: { childUserId: v.childUserId, flags: v.riskFlags } });
}

/**
 * School route: an org admin or teacher confirms a student's guardian from the
 * school's own records (with a declaration and their name). Audited.
 */
export async function confirmGuardianBySchool(input: { member: OrgMemberDoc; actorId: string; confirmedByName: string }) {
  if (!input.member.under18) throw new ApiError(400, "Only under-18 members need a guardian confirmed.", "bad_request");
  if (!input.member.guardianPhoneEnc) throw new ApiError(400, "Add the guardian's phone first.", "bad_request");
  await (await C.orgMembers()).updateOne({ _id: input.member._id }, { $set: { guardianLevel: "school_verified" } });
  await audit({
    actorId: input.actorId,
    action: "identity.guardian.school_confirmed",
    targetType: "org_member",
    targetId: input.member._id,
    meta: { orgId: input.member.orgId, confirmedByName: input.confirmedByName, declaration: true },
  });
}
