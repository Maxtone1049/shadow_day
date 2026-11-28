// Creates (or resets) a super admin account so you can reach the admin dashboard.
//   npm run admin:create                         -> admin@shadowday.local, random password
//   npm run admin:create -- --email you@site.com --name Ada
//   npm run admin:create -- --email you@site.com --reset-mfa   (re-enrol the authenticator app)
// The password is generated randomly and printed ONCE. Change it after first login.
// On first sign-in you'll be sent to /admin/verify to link an authenticator app (required for admins).
import { MongoClient } from "mongodb";
import { randomBytes, randomUUID, scrypt } from "node:crypto";

const args = process.argv.slice(2);
const arg = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 && args[i + 1] && !args[i + 1].startsWith("--") ? args[i + 1] : fallback;
};
const email = String(arg("email", process.env.ADMIN_EMAIL ?? "admin@shadowday.local")).trim().toLowerCase();
const firstName = String(arg("name", "Admin")).slice(0, 50);
const resetMfa = args.includes("--reset-mfa");

if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(email) || email.length > 254) {
  console.error("Enter a valid email with --email.");
  process.exit(1);
}
const uri = process.env.MONGODB_ADMIN_URI ?? process.env.MONGODB_URI;
if (!uri) {
  console.error("Set MONGODB_ADMIN_URI or MONGODB_URI (in .env).");
  process.exit(1);
}

// Same format and parameters as src/lib/core/password.ts.
const N = 2 ** 17, R = 8, P = 1, KEY_LEN = 64;
function hashPassword(pw) {
  const salt = randomBytes(16);
  return new Promise((resolve, reject) =>
    scrypt(pw.normalize("NFKC"), salt, KEY_LEN, { N, r: R, p: P, maxmem: 256 * 1024 * 1024 }, (err, key) =>
      err ? reject(err) : resolve(`scrypt$${N}$${R}$${P}$${salt.toString("base64")}$${key.toString("base64")}`)));
}

const password = randomBytes(18).toString("base64url"); // 24 characters
const passwordHash = await hashPassword(password);

const client = new MongoClient(uri, { serverSelectionTimeoutMS: 30000, connectTimeoutMS: 30000 });
await client.connect();
try {
  const db = client.db(process.env.MONGODB_DB ?? "shadowday");
  const users = db.collection("users");
  const now = new Date();
  const existing = await users.findOne({ email });
  let userId;

  if (existing) {
    userId = existing._id;
    const set = { passwordHash, emailVerifiedAt: existing.emailVerifiedAt ?? now, suspendedAt: null, deletionRequestedAt: null, updatedAt: now };
    if (resetMfa) Object.assign(set, { totpSecret: null, totpLastCounter: -1 });
    await users.updateOne({ _id: userId }, { $set: set, $addToSet: { roles: "super_admin" } });
    // Sign out any existing sessions for this account.
    await db.collection("sessions").deleteMany({ userId });
  } else {
    userId = randomUUID();
    await users.insertOne({
      _id: userId,
      email,
      emailVerifiedAt: now,
      passwordHash,
      firstName,
      ageBand: "18+",
      roles: ["super_admin"],
      orgId: null,
      orgRole: null,
      phoneEnc: null,
      phoneIndex: null,
      guardianUserId: null,
      guardianPhoneEnc: null,
      guardianVerifiedAt: null,
      verificationLevel: "basic",
      guardianLevel: "none",
      marketingOptIn: false,
      marketingOptInAt: null,
      totpSecret: null,
      totpLastCounter: -1,
      suspendedAt: null,
      deletionRequestedAt: null,
      createdAt: now,
      updatedAt: now,
    });
  }

  await db.collection("audit_log").insertOne({
    _id: randomUUID(),
    at: now,
    actorId: null,
    action: existing ? "admin.cli_reset" : "admin.cli_create",
    targetType: "user",
    targetId: userId,
    reason: "scripts/create-admin.mjs",
    meta: { resetMfa },
  });

  console.log(`\n${existing ? "Updated" : "Created"} super admin account`);
  console.log(`  Email:    ${email}`);
  console.log(`  Password: ${password}`);
  console.log("\nThis password is shown once. Store it in a password manager and change it after signing in.");
  console.log("Sign in at /login, then link an authenticator app at /admin/verify.\n");
} finally {
  await client.close();
}
