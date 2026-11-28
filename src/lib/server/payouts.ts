import "server-only";
import { randomUUID } from "node:crypto";
import { C, type PayoutDoc } from "./db";
import { payoutEligible, groupPayouts } from "@/lib/core/platform";
import { initiateTransfer, verifyTransfer } from "./paystack";
import { audit } from "./audit";
import { log } from "./logger";

export async function earningsFor(leadUserId: string) {
  const now = Date.now();
  const bookings = await (await C.bookings())
    .find({ leadUserId, status: { $in: ["confirmed", "pending_consent", "checked_in", "completed"] } }, { projection: { checkInCodeHash: 0, checkInCodeEnc: 0 } })
    .sort({ startsAt: -1 })
    .limit(200)
    .toArray();
  let upcomingMinor = 0, waitingMinor = 0, readyMinor = 0;
  for (const b of bookings) {
    if (b.payoutId) continue;
    if (b.status === "confirmed" || b.status === "pending_consent") upcomingMinor += b.leadReceivesMinor;
    else if (payoutEligible(b, now)) readyMinor += b.leadReceivesMinor;
    else waitingMinor += b.leadReceivesMinor;
  }
  const payouts = await (await C.payouts()).find({ leadUserId }).sort({ createdAt: -1 }).limit(30).toArray();
  const account = await (await C.payoutAccounts()).findOne({ _id: leadUserId });
  return {
    currency: "NGN",
    upcomingMinor,
    waitingMinor,
    readyMinor,
    hasPayoutAccount: !!account,
    account: account ? { bankName: account.bankName, accountLast4: account.accountLast4, accountName: account.accountName } : null,
    payouts: payouts.map((p) => ({ _id: p._id, amountMinor: p.amountMinor, status: p.status, days: p.bookingIds.length, createdAt: p.createdAt })),
  };
}

/**
 * Creates payouts (status pending_approval) for every Lead with eligible days
 * and a payout account. Bookings are claimed atomically so a day can never be
 * in two payouts.
 */
export async function createPayoutBatch(adminId: string) {
  const now = Date.now();
  const bookings = await C.bookings();
  const candidates = await bookings
    .find({ status: { $in: ["checked_in", "completed"] }, payoutId: null, disputeOpen: { $ne: true }, endsAt: { $lt: new Date(now - 7 * 86_400_000) } }, { projection: { _id: 1, leadUserId: 1, leadReceivesMinor: 1, currency: 1, status: 1, endsAt: 1, payoutId: 1, disputeOpen: 1 } })
    .limit(5000)
    .toArray();
  const eligible = candidates.filter((b) => payoutEligible(b, now));
  const accounts = await C.payoutAccounts();
  const created: string[] = [];
  let skippedNoAccount = 0;
  for (const g of groupPayouts(eligible)) {
    if (g.currency !== "NGN") continue;
    if (!(await accounts.findOne({ _id: g.leadUserId }, { projection: { _id: 1 } }))) {
      skippedNoAccount++;
      continue;
    }
    const id = randomUUID();
    const claim = await bookings.updateMany({ _id: { $in: g.bookingIds }, payoutId: null }, { $set: { payoutId: id } });
    if (claim.modifiedCount !== g.bookingIds.length) {
      // Someone else claimed some of these: release ours and skip.
      await bookings.updateMany({ payoutId: id }, { $set: { payoutId: null } });
      continue;
    }
    const doc: PayoutDoc = {
      _id: id,
      leadUserId: g.leadUserId,
      amountMinor: g.amountMinor,
      currency: "NGN",
      bookingIds: g.bookingIds,
      status: "pending_approval",
      createdBy: adminId,
      approvedBy: null,
      transferReference: `po_${id.replace(/-/g, "")}`,
      failureReason: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    await (await C.payouts()).insertOne(doc);
    created.push(id);
  }
  await audit({ actorId: adminId, action: "payouts.batch_created", targetType: "payout", meta: { count: created.length, skippedNoAccount } });
  return { created: created.length, skippedNoAccount };
}

/** Approve (second admin) and send through Paystack, or reject and release the days. */
export async function decidePayout(p: PayoutDoc, adminId: string, action: "approve" | "reject", reason: string) {
  const payouts = await C.payouts();
  if (action === "reject") {
    const res = await payouts.updateOne({ _id: p._id, status: "pending_approval" }, { $set: { status: "rejected", approvedBy: adminId, failureReason: reason, updatedAt: new Date() } });
    if (res.modifiedCount) await (await C.bookings()).updateMany({ payoutId: p._id }, { $set: { payoutId: null } });
    await audit({ actorId: adminId, action: "payout.rejected", targetType: "payout", targetId: p._id, reason });
    return { status: "rejected" as const };
  }
  const account = await (await C.payoutAccounts()).findOne({ _id: p.leadUserId });
  if (!account) return { status: "failed" as const, message: "The Lead has no payout account." };
  const lock = await payouts.updateOne({ _id: p._id, status: "pending_approval" }, { $set: { status: "processing", approvedBy: adminId, updatedAt: new Date() } });
  if (lock.modifiedCount === 0) return { status: "processing" as const, message: "Already processed." };
  await audit({ actorId: adminId, action: "payout.approved", targetType: "payout", targetId: p._id, reason, meta: { amountMinor: p.amountMinor } });
  const t = await initiateTransfer({ amountMinor: p.amountMinor, recipientCode: account.recipientCode, reference: p.transferReference, reason: "Shadowday payout" });
  if (!t.ok) {
    await markPayoutFailed(p._id, t.message || "Transfer could not start");
    return { status: "failed" as const, message: "Paystack refused the transfer. The days were released for the next batch." };
  }
  return { status: "processing" as const };
}

export async function markPayoutFailed(payoutId: string, reason: string) {
  await (await C.payouts()).updateOne({ _id: payoutId, status: { $in: ["processing", "pending_approval"] } }, { $set: { status: "failed", failureReason: reason.slice(0, 300), updatedAt: new Date() } });
  await (await C.bookings()).updateMany({ payoutId }, { $set: { payoutId: null } });
  log.warn("Payout failed", { payoutId });
}

/** Called from the Paystack webhook for transfer events (verified again server-to-server). */
export async function handleTransferEvent(reference: string) {
  const p = await (await C.payouts()).findOne({ transferReference: reference });
  if (!p || p.status !== "processing") return;
  const v = await verifyTransfer(reference);
  if (!v) return;
  if (v.status === "success" && v.amountMinor === p.amountMinor) {
    await (await C.payouts()).updateOne({ _id: p._id, status: "processing" }, { $set: { status: "paid", updatedAt: new Date() } });
    await audit({ actorId: null, action: "payout.paid", targetType: "payout", targetId: p._id });
  } else if (["failed", "reversed", "abandoned"].includes(v.status)) {
    await markPayoutFailed(p._id, `Transfer ${v.status}`);
    await audit({ actorId: null, action: "payout.failed", targetType: "payout", targetId: p._id, meta: { status: v.status } });
  }
}
