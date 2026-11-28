// One-time database setup: indexes, schema validation and least-privilege users.
// Run once per environment with an ADMIN connection string (never the app's):
//   MONGODB_ADMIN_URI="mongodb+srv://admin:...@cluster/" MONGODB_DB=shadowday APP_DB_PASSWORD=... node scripts/db-setup.mjs
//
// "Role-level security" for MongoDB is achieved in three layers:
//  1. The app connects as `sd_app`, which can only read/write the app database
//     (no admin rights, no other databases) and can only INSERT into audit_log.
//  2. JSON-schema validators reject documents with unexpected shapes or roles.
//  3. Every application query passes through record-level scopes (src/lib/core/rbac.ts).
import { MongoClient } from "mongodb";

const uri = process.env.MONGODB_ADMIN_URI;
const dbName = process.env.MONGODB_DB ?? "shadowday";
const appPassword = process.env.APP_DB_PASSWORD;
if (!uri || !appPassword || appPassword.length < 24) {
  console.error("Set MONGODB_ADMIN_URI and APP_DB_PASSWORD (24+ characters).");
  process.exit(1);
}

const client = new MongoClient(uri);
await client.connect();
const db = client.db(dbName);

async function ensureCollection(name, validator) {
  const exists = (await db.listCollections({ name }).toArray()).length > 0;
  if (!exists) await db.createCollection(name, validator ? { validator, validationLevel: "strict", validationAction: "error" } : {});
  else if (validator) await db.command({ collMod: name, validator, validationLevel: "strict", validationAction: "error" });
}

const ROLES = ["guest", "guardian", "lead", "org_admin", "org_teacher", "org_viewer", "admin_support", "admin_safety", "admin_finance", "admin_content", "admin_ops", "super_admin"];

await ensureCollection("users", {
  $jsonSchema: {
    bsonType: "object",
    required: ["_id", "email", "passwordHash", "firstName", "ageBand", "roles", "createdAt"],
    properties: {
      _id: { bsonType: "string" },
      email: { bsonType: "string", maxLength: 254 },
      passwordHash: { bsonType: "string", pattern: "^scrypt\\$" },
      firstName: { bsonType: "string", maxLength: 50 },
      ageBand: { enum: ["15-17", "18+"] },
      roles: { bsonType: "array", items: { enum: ROLES }, maxItems: 6 },
      marketingOptIn: { bsonType: "bool" },
      verificationLevel: { enum: ["basic", "id_verified"] },
      guardianLevel: { enum: ["none", "sms_only", "verified", "school_verified"] },
    },
  },
});
await ensureCollection("bookings", {
  $jsonSchema: {
    bsonType: "object",
    required: ["_id", "listingId", "leadUserId", "status", "priceMinor", "startsAt"],
    properties: {
      status: { enum: ["pending_payment", "pending_consent", "confirmed", "checked_in", "completed", "cancelled", "no_show"] },
      priceMinor: { bsonType: ["int", "long", "double"], minimum: 0 },
      currency: { enum: ["NGN", "GBP", "USD"] },
      format: { enum: ["virtual", "physical"] },
    },
  },
});
// Guardian ID checks: result and provider reference only (never a raw NIN, phone or selfie).
await ensureCollection("guardian_verifications", {
  $jsonSchema: {
    bsonType: "object",
    required: ["_id", "childUserId", "method", "status", "videoCallStatus", "createdAt"],
    additionalProperties: false,
    properties: {
      _id: { bsonType: "string" },
      childUserId: { bsonType: "string" },
      guardianFirstName: { bsonType: "string", maxLength: 50 },
      guardianLastName: { bsonType: "string", maxLength: 50 },
      relationship: { enum: ["parent", "legal_guardian"] },
      method: { enum: ["nin_selfie", "school"] },
      providerRef: { bsonType: ["string", "null"], maxLength: 200 },
      ninIndex: { bsonType: ["string", "null"], maxLength: 128 },
      phoneIndex: { bsonType: ["string", "null"], maxLength: 128 },
      nameMatch: { bsonType: "bool" },
      phoneMatch: { bsonType: "bool" },
      livenessPassed: { bsonType: "bool" },
      status: { enum: ["pending", "verified", "failed", "revoked"] },
      riskFlags: { bsonType: "array", items: { bsonType: "string", maxLength: 64 }, maxItems: 20 },
      videoCallStatus: { enum: ["not_required", "required", "passed", "failed"] },
      verifiedBy: { bsonType: ["string", "null"] },
      checkedAt: { bsonType: ["date", "null"] },
      createdAt: { bsonType: "date" },
      decidedAt: { bsonType: ["date", "null"] },
    },
  },
});
// Adults' own ID checks: result and provider reference only.
await ensureCollection("id_verifications", {
  $jsonSchema: {
    bsonType: "object",
    required: ["_id", "userId", "status", "createdAt"],
    additionalProperties: false,
    properties: {
      _id: { bsonType: "string" },
      userId: { bsonType: "string" },
      providerRef: { bsonType: ["string", "null"], maxLength: 200 },
      ninIndex: { bsonType: ["string", "null"], maxLength: 128 },
      nameMatch: { bsonType: "bool" },
      livenessPassed: { bsonType: "bool" },
      status: { enum: ["pending", "verified", "failed"] },
      createdAt: { bsonType: "date" },
      decidedAt: { bsonType: ["date", "null"] },
    },
  },
});
const OTHER = ["sessions", "listings", "consents", "codes", "safety_cases", "audit_log", "rate_limits", "cookie_consents", "lead_applications", "orgs", "org_members", "seo",
  "messages", "reviews", "reports", "disputes", "support_tickets", "payout_accounts", "payouts", "invoices", "claims", "catalog", "drops", "settings", "campaigns", "guardian_verifications", "id_verifications"];
for (const name of OTHER) {
  await ensureCollection(name);
}

// Indexes (unique keys + automatic expiry of temporary data).
await db.collection("users").createIndex({ email: 1 }, { unique: true });
await db.collection("sessions").createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 });
await db.collection("sessions").createIndex({ userId: 1 });
await db.collection("codes").createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 });
await db.collection("codes").createIndex({ userId: 1, purpose: 1 });
await db.collection("rate_limits").createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 });
await db.collection("listings").createIndex({ slug: 1 }, { unique: true });
await db.collection("listings").createIndex({ status: 1, city: 1, updatedAt: -1 });
await db.collection("bookings").createIndex({ reference: 1 }, { unique: true });
await db.collection("bookings").createIndex({ paymentReference: 1 }, { sparse: true });
await db.collection("bookings").createIndex({ guestUserId: 1, startsAt: -1 });
await db.collection("bookings").createIndex({ leadUserId: 1, startsAt: -1 });
await db.collection("bookings").createIndex({ orgId: 1, startsAt: -1 });
await db.collection("consents").createIndex({ tokenHash: 1 }, { unique: true });
await db.collection("audit_log").createIndex({ at: -1 });
// Cookie consent records are kept for 2 years, then expire automatically.
await db.collection("cookie_consents").createIndex({ at: 1 }, { expireAfterSeconds: 60 * 60 * 24 * 730 });

// Platform features
await db.collection("messages").createIndex({ bookingId: 1, createdAt: 1 });
await db.collection("messages").createIndex({ participantIds: 1, createdAt: -1 });
// Messages are deleted automatically 12 months after the day (expireAt).
await db.collection("messages").createIndex({ expireAt: 1 }, { expireAfterSeconds: 0 });
await db.collection("reviews").createIndex({ bookingId: 1 }, { unique: true });
await db.collection("reviews").createIndex({ listingId: 1, createdAt: -1 });
await db.collection("reports").createIndex({ status: 1, createdAt: 1 });
await db.collection("disputes").createIndex({ bookingId: 1 }, { unique: true });
await db.collection("disputes").createIndex({ status: 1, createdAt: 1 });
await db.collection("support_tickets").createIndex({ status: 1, updatedAt: -1 });
await db.collection("support_tickets").createIndex({ reference: 1 }, { unique: true });
await db.collection("lead_applications").createIndex({ userId: 1, createdAt: -1 });
await db.collection("lead_applications").createIndex({ status: 1, createdAt: 1 });
await db.collection("payouts").createIndex({ leadUserId: 1, createdAt: -1 });
await db.collection("payouts").createIndex({ transferReference: 1 }, { unique: true });
await db.collection("bookings").createIndex({ status: 1, endsAt: 1, payoutId: 1 });
await db.collection("orgs").createIndex({ verifiedAt: 1, createdAt: -1 });
await db.collection("org_members").createIndex({ orgId: 1, className: 1 });
await db.collection("invoices").createIndex({ number: 1 }, { unique: true });
await db.collection("claims").createIndex({ status: 1, createdAt: -1 });
await db.collection("drops").createIndex({ startsAt: 1, endsAt: 1 });
await db.collection("guardian_verifications").createIndex({ childUserId: 1, createdAt: -1 });
await db.collection("guardian_verifications").createIndex({ status: 1, videoCallStatus: 1, createdAt: 1 });
await db.collection("guardian_verifications").createIndex({ ninIndex: 1 }, { sparse: true });
await db.collection("guardian_verifications").createIndex({ phoneIndex: 1 }, { sparse: true });
await db.collection("guardian_verifications").createIndex({ providerRef: 1 }, { sparse: true });
await db.collection("id_verifications").createIndex({ userId: 1, createdAt: -1 });
await db.collection("id_verifications").createIndex({ providerRef: 1 }, { sparse: true });
await db.collection("bookings").createIndex({ guardianPayTokenHash: 1 }, { sparse: true });
await db.collection("sessions").createIndex({ userId: 1, deviceFp: 1, lastSeenAt: -1 });

// Verification levels: fill in accounts created before levels existed.
// Under 18s already approved by SMS become "sms_only"; nobody is raised further.
await db.collection("users").updateMany({ verificationLevel: { $exists: false } }, { $set: { verificationLevel: "basic" } });
await db.collection("users").updateMany(
  { guardianLevel: { $exists: false }, ageBand: "15-17", guardianVerifiedAt: { $ne: null } },
  { $set: { guardianLevel: "sms_only" } },
);
await db.collection("users").updateMany({ guardianLevel: { $exists: false } }, { $set: { guardianLevel: "none" } });

// Least-privilege database roles and user for the app.
const roleName = "sdAppRole";
const allCollections = ["users", "bookings", ...OTHER.filter((c) => c !== "audit_log"), "uploads.files", "uploads.chunks"];
const privileges = [
  ...allCollections.map((c) => ({ resource: { db: dbName, collection: c }, actions: ["find", "insert", "update", "remove", "createIndex"] })),
  // Audit log: insert and read only. The app can never edit or delete audit entries.
  { resource: { db: dbName, collection: "audit_log" }, actions: ["find", "insert"] },
];
const existingRole = await db.command({ rolesInfo: roleName });
if (existingRole.roles.length) await db.command({ updateRole: roleName, privileges, roles: [] });
else await db.command({ createRole: roleName, privileges, roles: [] });

const existingUser = await db.command({ usersInfo: "sd_app" });
if (existingUser.users.length) await db.command({ updateUser: "sd_app", pwd: appPassword, roles: [{ role: roleName, db: dbName }] });
else await db.command({ createUser: "sd_app", pwd: appPassword, roles: [{ role: roleName, db: dbName }] });

console.log("Database ready: validators, indexes, TTLs and the least-privilege sd_app user.");
await client.close();
