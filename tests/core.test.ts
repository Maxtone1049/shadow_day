// Run with: npm run test:core   (node --test tests/*.test.ts)
import { test } from "node:test";
import assert from "node:assert/strict";
import { randomBytes, createHmac } from "node:crypto";

import { hashPassword, verifyPassword, checkPasswordPolicy, needsRehash } from "../src/lib/core/password.ts";
import { randomToken, sha256, signValue, verifySignedValue, numericCode } from "../src/lib/core/tokens.ts";
import { totp, verifyTotp, base32Encode, base32Decode } from "../src/lib/core/totp.ts";
import { parseKeyRing, encryptField, decryptField, blindIndex } from "../src/lib/core/fieldcrypto.ts";
import { isRequestOriginAllowed, corsOriginFor, normalizeOrigin } from "../src/lib/core/origin.ts";
import { checkRate, MemoryStore } from "../src/lib/core/ratelimit.ts";
import { redact } from "../src/lib/core/redact.ts";
import { validateUpload, detectType } from "../src/lib/core/upload.ts";
import { slugify, listingSlug, isValidSlug } from "../src/lib/core/slug.ts";
import { verifyPaystackSignature } from "../src/lib/core/webhook.ts";
import { contrastRatio, PALETTE, REQUIRED_PAIRS } from "../src/lib/core/contrast.ts";
import { buildCsp, securityHeaders, isNoIndexPath } from "../src/lib/core/headers.ts";
import { safeJsonLd, listingLd } from "../src/lib/core/jsonld.ts";
import { normalizePhone, maskPhone } from "../src/lib/core/phone.ts";
import { priceBreakdown, refundFor, formatMoney } from "../src/lib/core/money.ts";
import { can, bookingScope, bookingWriteScope, userScope, orgMemberScope, permissionsOf, type Actor } from "../src/lib/core/rbac.ts";

test("passwords: hash, verify, reject wrong password", async () => {
  const h = await hashPassword("correct horse battery staple");
  assert.match(h, /^scrypt\$131072\$8\$1\$/);
  assert.equal(await verifyPassword("correct horse battery staple", h), true);
  assert.equal(await verifyPassword("wrong password here", h), false);
  assert.equal(needsRehash(h), false);
  assert.equal(await verifyPassword("x", "not-a-hash"), false);
});

test("passwords: same password gives different hashes (random salt)", async () => {
  const a = await hashPassword("another strong passphrase");
  const b = await hashPassword("another strong passphrase");
  assert.notEqual(a, b);
});

test("password policy", () => {
  assert.ok(checkPasswordPolicy("short"));
  assert.ok(checkPasswordPolicy("password123"));
  assert.ok(checkPasswordPolicy("tunde-likes-music", ["tunde"]));
  assert.equal(checkPasswordPolicy("green mango ladder 42"), null);
});

test("tokens: random, hashed, signed values expire and resist tampering", () => {
  assert.equal(randomToken().length, 43);
  assert.match(numericCode(6), /^\d{6}$/);
  assert.equal(sha256("abc"), "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
  const secret = "s".repeat(40);
  const t = signValue(secret, { uid: "u1", list: "marketing" }, 60, 1_000_000);
  assert.deepEqual(verifySignedValue(secret, t, 1_000_000)?.uid, "u1");
  assert.equal(verifySignedValue(secret, t, 1_000_000 + 61_000), null, "expired");
  const tampered = t.replace(/^./, (c) => (c === "e" ? "f" : "e"));
  assert.equal(verifySignedValue(secret, tampered, 1_000_000), null, "tampered");
  assert.equal(verifySignedValue("x".repeat(40), t, 1_000_000), null, "wrong secret");
  assert.throws(() => signValue("short", {}, 60));
});

test("TOTP matches RFC 6238 test vector and rejects reuse", () => {
  const secret = base32Encode(Buffer.from("12345678901234567890"));
  assert.equal(base32Decode(secret).toString(), "12345678901234567890");
  assert.equal(totp(secret, 59_000, 8), "94287082");
  assert.equal(totp(secret, 1111111109_000, 8), "07081804");
  const now = 1_700_000_000_000;
  const code = totp(secret, now);
  const counter = verifyTotp(secret, code, now);
  assert.notEqual(counter, null);
  assert.equal(verifyTotp(secret, code, now, counter!), null, "same code can't be used twice");
  assert.equal(verifyTotp(secret, "000000", now), code === "000000" ? counter : null);
  assert.equal(verifyTotp(secret, "12345", now), null);
});

test("field encryption round trip, key rotation and blind index", () => {
  const k1 = randomBytes(32).toString("base64");
  const k2 = randomBytes(32).toString("base64");
  const oldRing = parseKeyRing(`v1:${k1}`);
  const enc = encryptField(oldRing, "+2348030000000");
  assert.ok(!enc.includes("2348030000000"));
  const newRing = parseKeyRing(`v2:${k2},v1:${k1}`);
  assert.equal(decryptField(newRing, enc), "+2348030000000", "old data still readable after rotation");
  assert.ok(encryptField(newRing, "x").startsWith("v2."));
  const bad = enc.slice(0, -2) + (enc.endsWith("A") ? "BB" : "AA");
  assert.throws(() => decryptField(newRing, bad), "tampering is detected");
  assert.equal(blindIndex("k".repeat(32), " A@B.com "), blindIndex("k".repeat(32), "a@b.com"));
  assert.throws(() => parseKeyRing("v1:short"));
});

test("CSRF origin check and CORS allowlist", () => {
  const allowed = ["https://shadowday.ng"];
  const base = { allowedOrigins: allowed, secFetchSite: null, usesCookieAuth: true };
  assert.equal(isRequestOriginAllowed({ ...base, method: "GET", origin: "https://evil.example" }), true);
  assert.equal(isRequestOriginAllowed({ ...base, method: "POST", origin: "https://shadowday.ng" }), true);
  assert.equal(isRequestOriginAllowed({ ...base, method: "POST", origin: "https://evil.example" }), false);
  assert.equal(isRequestOriginAllowed({ ...base, method: "POST", origin: null }), false);
  assert.equal(isRequestOriginAllowed({ ...base, method: "POST", origin: null, secFetchSite: "same-origin" }), true);
  assert.equal(isRequestOriginAllowed({ ...base, method: "DELETE", origin: "https://evil.example", usesCookieAuth: false }), true);
  assert.equal(corsOriginFor("https://evil.example", allowed), null);
  assert.equal(corsOriginFor("https://shadowday.ng", allowed), "https://shadowday.ng");
});

test("site origins pasted in common shapes are cleaned, bad ones return null", () => {
  assert.equal(normalizeOrigin("https://shadow-day-app.vercel.app"), "https://shadow-day-app.vercel.app");
  assert.equal(normalizeOrigin("shadow-day-app.vercel.app"), "https://shadow-day-app.vercel.app");
  assert.equal(normalizeOrigin("https://shadow-day-app.vercel.app/"), "https://shadow-day-app.vercel.app");
  assert.equal(normalizeOrigin('  "https://shadow-day-app.vercel.app"  '), "https://shadow-day-app.vercel.app");
  assert.equal(normalizeOrigin("http://localhost:3000"), "http://localhost:3000");
  assert.equal(normalizeOrigin(""), null);
  assert.equal(normalizeOrigin(undefined), null);
  assert.equal(normalizeOrigin("https://"), null);
  assert.equal(normalizeOrigin("ftp://example.com"), null);
  assert.equal(normalizeOrigin("not a url"), null);
});

test("rate limiting blocks after the limit and recovers later", async () => {
  const store = new MemoryStore();
  const rule = { limit: 5, windowMs: 60_000 };
  const t0 = 1_000_000_020_000;
  for (let i = 0; i < 5; i++) assert.equal((await checkRate(store, "login:1.2.3.4", rule, t0)).allowed, true);
  const blocked = await checkRate(store, "login:1.2.3.4", rule, t0);
  assert.equal(blocked.allowed, false);
  assert.ok(blocked.retryAfterSeconds > 0);
  assert.equal((await checkRate(store, "login:5.6.7.8", rule, t0)).allowed, true, "other IPs unaffected");
  assert.equal((await checkRate(store, "login:1.2.3.4", rule, t0 + 3 * 60_000)).allowed, true);
});

test("log redaction hides secrets and masks personal data", () => {
  const out = redact({
    email: "tunde@example.com",
    phone: "+2348030001234",
    password: "hunter2hunter2",
    headers: { authorization: "Bearer abc.def", cookie: "sd_session=xyz" },
    nested: { token: "t", note: "uri mongodb+srv://user:pw@cluster/db and sk_live_123abc" },
    err: new Error("Failed with Bearer secrettoken"),
  }) as any;
  assert.equal(out.password, "[REDACTED]");
  assert.equal(out.headers.authorization, "[REDACTED]");
  assert.equal(out.headers.cookie, "[REDACTED]");
  assert.equal(out.nested.token, "[REDACTED]");
  assert.equal(out.email, "t***@example.com");
  assert.equal(out.phone.endsWith("1234"), true);
  assert.ok(!out.phone.includes("803"));
  assert.ok(!JSON.stringify(out).includes("pw@cluster"));
  assert.ok(!JSON.stringify(out).includes("sk_live_123abc"));
  assert.ok(!JSON.stringify(out).includes("secrettoken"));
});

test("upload validation uses magic bytes, not names", () => {
  const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
  const jpg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);
  const svg = new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>');
  const html = new TextEncoder().encode("<html><script>alert(1)</script></html>");
  const pdfOk = new TextEncoder().encode("%PDF-1.7\n1 0 obj << /Type /Catalog >> endobj");
  const pdfJs = new TextEncoder().encode("%PDF-1.7\n1 0 obj << /OpenAction << /S /JavaScript /JS (app.alert(1)) >> >>");
  const id = "a".repeat(24);
  assert.equal(detectType(png), "image/png");
  assert.equal(validateUpload("avatar", png, id).ok, true);
  assert.equal(validateUpload("avatar", jpg, id).ok, true);
  assert.equal(validateUpload("avatar", svg, id).ok, false);
  assert.equal(validateUpload("avatar", html, id).ok, false);
  assert.equal(validateUpload("avatar", pdfOk, id).ok, false, "PDF not allowed for avatars");
  assert.equal(validateUpload("leadIdDocument", pdfOk, id).ok, true);
  assert.equal(validateUpload("leadIdDocument", pdfJs, id).ok, false);
  assert.equal(validateUpload("avatar", new Uint8Array(4 * 1024 * 1024).fill(0xff), id).ok, false, "too big");
  assert.equal(validateUpload("avatar", png, "../../etc/passwd").ok, false);
  const ok = validateUpload("avatar", png, id);
  assert.equal(ok.ok && ok.storageName, `${id}.png`);
});

test("slugs are clean and safe", () => {
  assert.equal(slugify("Afrobeats Producer – Surulere!"), "afrobeats-producer-surulere");
  assert.equal(slugify("  Café & Bakery  "), "cafe-and-bakery");
  assert.equal(slugify("<script>alert(1)</script>"), "script-alert-1-script");
  assert.equal(listingSlug("Music producer", "Surulere", "AB12CD34ef"), "music-producer-surulere-ab12cd34");
  assert.equal(isValidSlug("music-producer-surulere"), true);
  assert.equal(isValidSlug("Music_Producer"), false);
  assert.ok(slugify("word ".repeat(40)).length <= 80);
});

test("Paystack webhook signature", () => {
  const body = JSON.stringify({ event: "charge.success", data: { reference: "BK-1" } });
  const secret = "sk_test_abc";
  const sig = createHmac("sha512", secret).update(body).digest("hex");
  assert.equal(verifyPaystackSignature(body, sig, secret), true);
  assert.equal(verifyPaystackSignature(body + " ", sig, secret), false);
  assert.equal(verifyPaystackSignature(body, null, secret), false);
  assert.equal(verifyPaystackSignature(body, "00", secret), false);
});

test("every colour pair meets WCAG AA contrast", () => {
  for (const p of REQUIRED_PAIRS) {
    const ratio = contrastRatio(PALETTE[p.fg], PALETTE[p.bg]);
    assert.ok(ratio >= p.min, `${p.use}: ${p.fg} on ${p.bg} is ${ratio.toFixed(2)}:1, needs ${p.min}:1`);
  }
});

test("security headers and noindex rules", () => {
  const csp = buildCsp("abc123", { isDev: false });
  assert.match(csp, /script-src 'self' 'nonce-abc123' 'strict-dynamic'/);
  assert.match(csp, /frame-ancestors 'none'/);
  assert.match(csp, /object-src 'none'/);
  assert.ok(!csp.includes("unsafe-eval"));
  const h = securityHeaders(csp, true);
  assert.match(h["Strict-Transport-Security"], /max-age=63072000/);
  assert.equal(h["X-Frame-Options"], "DENY");
  assert.equal(securityHeaders(csp, false)["Strict-Transport-Security"], undefined);
  assert.equal(isNoIndexPath("/admin/safety"), true);
  assert.equal(isNoIndexPath("/account"), true);
  assert.equal(isNoIndexPath("/careers/music-producer-surulere-ab12"), false);
  assert.equal(isNoIndexPath("/legal/privacy"), false);
  assert.equal(isNoIndexPath("/leadership"), false, "only exact prefixes");
});

test("JSON-LD cannot break out of its script tag; no fake ratings", () => {
  const s = safeJsonLd({ name: "</script><script>alert(1)</script>" });
  assert.ok(!s.includes("</script>"));
  assert.ok(!s.includes("<"));
  const noReviews = listingLd({ url: "u", title: "t", description: "d", city: "Lagos", priceNaira: 40000 });
  assert.equal("aggregateRating" in noReviews, false);
  const withReviews = listingLd({ url: "u", title: "t", description: "d", city: "Lagos", priceNaira: 40000, ratingValue: 4.8, reviewCount: 12 });
  assert.equal((withReviews as any).aggregateRating.reviewCount, 12);
});

test("phone normalisation", () => {
  assert.equal(normalizePhone("0803 000 1234"), "+2348030001234");
  assert.equal(normalizePhone("+234 803 000 1234"), "+2348030001234");
  assert.equal(normalizePhone("2348030001234"), "+2348030001234");
  assert.equal(normalizePhone("0103 000 1234"), null);
  assert.equal(normalizePhone("07700 900123", "GB"), "+447700900123");
  assert.equal(normalizePhone("abc"), null);
  assert.equal(maskPhone("+2348030001234"), "+234 ••• ••• 1234");
});

test("money: guest pays list price only, refunds follow policy", () => {
  const b = priceBreakdown(4_000_000);
  assert.deepEqual(b, { guestPays: 4_000_000, bookingFee: 0, commission: 800_000, leadReceives: 3_200_000 });
  assert.equal(formatMoney(4_000_000, "NGN"), "₦40,000");
  assert.deepEqual(refundFor(4_000_000, 80, "guest"), { refund: 4_000_000, credit: 0 });
  assert.deepEqual(refundFor(4_000_000, 10, "guest"), { refund: 0, credit: 4_000_000 });
  assert.deepEqual(refundFor(4_000_000, 1, "lead"), { refund: 4_000_000, credit: 0 });
  assert.throws(() => priceBreakdown(-1));
});

test("RBAC: admins need two-step verification; scopes limit records", () => {
  const guest: Actor = { id: "u1", roles: ["guest"] };
  const lead: Actor = { id: "u2", roles: ["guest", "lead"] };
  const teacher: Actor = { id: "u3", roles: ["guest"], orgId: "o1", orgRole: "org_teacher" };
  const viewer: Actor = { id: "u4", roles: ["guest"], orgId: "o1", orgRole: "org_viewer" };
  const finNoMfa: Actor = { id: "a1", roles: ["admin_finance"], mfaVerified: false };
  const fin: Actor = { id: "a1", roles: ["admin_finance"], mfaVerified: true };
  const suspended: Actor = { id: "u9", roles: ["guest"], suspended: true };

  assert.equal(can(guest, "booking:read:any"), false);
  assert.equal(can(finNoMfa, "payout:approve"), false, "no admin power before 2FA");
  assert.equal(can(fin, "payout:approve"), true);
  assert.equal(can(fin, "seo:manage"), false, "finance admins can't change SEO");
  assert.equal(permissionsOf({ id: "s", roles: ["super_admin"], mfaVerified: true }).has("team:manage"), true);

  assert.deepEqual(bookingScope(guest), { $or: [{ guestUserId: "u1" }, { guardianUserId: "u1" }] });
  assert.deepEqual((bookingScope(lead) as any).$or.at(-1), { leadUserId: "u2" });
  assert.deepEqual((bookingScope(teacher) as any).$or.at(-1), { orgId: "o1" });
  assert.equal(JSON.stringify(bookingWriteScope(viewer)).includes("o1"), false, "viewers can read, not change");
  assert.deepEqual(bookingScope(fin), {});
  assert.equal(bookingScope(suspended), null);
  assert.equal(bookingScope(null), null);
  assert.deepEqual(userScope(guest), { _id: "u1" });
  assert.equal(orgMemberScope(guest), null);
  assert.deepEqual(orgMemberScope(teacher), { orgId: "o1" });
});
