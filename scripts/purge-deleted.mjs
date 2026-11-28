// Daily job: permanently erases accounts whose deletion was requested 30+ days ago.
// Bookings are kept for tax/accounting but de-identified (the person's link is removed).
//   MONGODB_URI=... MONGODB_DB=shadowday node scripts/purge-deleted.mjs
import { MongoClient } from "mongodb";

const client = new MongoClient(process.env.MONGODB_URI);
await client.connect();
const db = client.db(process.env.MONGODB_DB ?? "shadowday");
const cutoff = new Date(Date.now() - 30 * 86_400_000);

const users = await db.collection("users").find({ deletionRequestedAt: { $lte: cutoff } }, { projection: { _id: 1 } }).toArray();
for (const { _id: id } of users) {
  await db.collection("sessions").deleteMany({ userId: id });
  await db.collection("codes").deleteMany({ userId: id });
  // Consent records are kept for the child-protection retention period (see Privacy Policy),
  // without the guardian's phone number or any link to the deleted account.
  await db.collection("consents").updateMany({ childUserId: id }, { $set: { childUserId: null, guardianPhoneEnc: "", tokenHash: `purged:${crypto.randomUUID()}`, otpHash: null } });
  await db.collection("cookie_consents").deleteMany({ userId: id });
  await db.collection("bookings").updateMany({ guestUserId: id }, { $set: { guestUserId: null, checkInCodeEnc: "" } });
  await db.collection("bookings").updateMany({ guardianUserId: id }, { $set: { guardianUserId: null } });
  await db.collection("lead_applications").deleteMany({ userId: id });
  await db.collection("payout_accounts").deleteOne({ _id: id });
  await db.collection("support_tickets").deleteMany({ userId: id });
  // Messages they sent stay in the other person's conversation without the content.
  await db.collection("messages").updateMany({ senderId: id }, { $set: { body: "Message from a deleted account.", senderId: "deleted" } });
  // Reviews keep the star rating (so Lead ratings stay honest) but lose the name and text.
  await db.collection("reviews").updateMany({ guestUserId: id }, { $set: { guestUserId: "deleted", guestFirstName: "Former guest", text: "" } });
  await db.collection("reports").updateMany({ reporterId: id }, { $set: { reporterId: "deleted", details: "" } });
  const files = await db.collection("uploads.files").find({ "metadata.ownerId": id }, { projection: { _id: 1 } }).toArray();
  for (const f of files) {
    await db.collection("uploads.chunks").deleteMany({ files_id: f._id });
    await db.collection("uploads.files").deleteOne({ _id: f._id });
  }
  await db.collection("users").deleteOne({ _id: id });
  await db.collection("audit_log").insertOne({ _id: crypto.randomUUID(), at: new Date(), actorId: null, action: "user.purged", targetType: "user", targetId: id, reason: "deletion request after 30 days", meta: {} });
}
console.log(`Purged ${users.length} account(s).`);

// Lead identity documents and proof of work: deleted 90 days after the decision.
// Only the decision itself is kept.
const docCutoff = new Date(Date.now() - 90 * 86_400_000);
const decided = await db
  .collection("lead_applications")
  .find({ decidedAt: { $lte: docCutoff }, $or: [{ idDocumentUploadId: { $ne: null } }, { proofUploadId: { $ne: null } }] })
  .toArray();
for (const app of decided) {
  for (const fileId of [app.idDocumentUploadId, app.proofUploadId].filter(Boolean)) {
    await db.collection("uploads.chunks").deleteMany({ files_id: fileId });
    await db.collection("uploads.files").deleteOne({ _id: fileId });
  }
  await db.collection("lead_applications").updateOne({ _id: app._id }, { $set: { idDocumentUploadId: null, proofUploadId: null } });
}
console.log(`Removed documents from ${decided.length} decided Lead application(s).`);

// ID-check results are child-safety records: kept 6 years, then deleted.
// (They hold only results, provider references and keyed hashes. Selfies stay
// with the provider; NINs and phone numbers are never stored.)
const idCutoff = new Date(Date.now() - 6 * 365 * 86_400_000);
const g = await db.collection("guardian_verifications").deleteMany({ createdAt: { $lte: idCutoff } });
const a = await db.collection("id_verifications").deleteMany({ createdAt: { $lte: idCutoff } });
console.log(`Removed ${g.deletedCount} guardian and ${a.deletedCount} adult ID-check result(s) older than 6 years.`);
await client.close();
