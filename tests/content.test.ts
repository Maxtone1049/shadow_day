// Static checks over the source tree, run with `node --test`.
// They catch regressions in SEO, accessibility and security rules that are easy
// to break by accident: one h1 per page, no tokens in browser storage, no raw
// HTML injection, no secrets exposed to the browser, metadata on every page,
// and no internal links pointing at pages that don't exist.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync, existsSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";

// fileURLToPath (not URL.pathname) so the paths also work on Windows.
const ROOT = fileURLToPath(new URL("..", import.meta.url));
const SRC = join(ROOT, "src");
const APP = join(SRC, "app");

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (/\.(tsx?|mjs)$/.test(name)) out.push(p);
  }
  return out;
}

const files = walk(SRC);
const pages = files.filter((f) => f.endsWith(`${sep}page.tsx`) || f.endsWith(`${sep}not-found.tsx`) || f.endsWith(`${sep}error.tsx`));
const read = (f: string) => readFileSync(f, "utf8");

// Pages whose h1 comes from a shared component.
const H1_FROM_COMPONENT: Record<string, string> = { LegalPage: "src/components/LegalPage.tsx" };

test("every page has exactly one h1", () => {
  for (const f of pages) {
    const s = read(f);
    let count = (s.match(/<h1[\s>]/g) ?? []).length;
    for (const comp of Object.keys(H1_FROM_COMPONENT)) if (new RegExp(`<${comp}[\\s>]`).test(s)) count += 1;
    assert.equal(count, 1, `${relative(ROOT, f)} has ${count} h1 elements`);
  }
});

test("shared components never add an extra h1", () => {
  for (const f of files.filter((x) => x.includes(`${sep}components${sep}`) && !x.endsWith("LegalPage.tsx"))) {
    assert.ok(!/<h1[\s>]/.test(read(f)), `${relative(ROOT, f)} renders an h1`);
  }
});

test("headings don't skip levels inside a page (no h3 before any h2)", () => {
  for (const f of pages) {
    const s = read(f);
    const firstH2 = s.search(/<h2[\s>]/);
    const firstH3 = s.search(/<h3[\s>]/);
    if (firstH3 !== -1) assert.ok(firstH2 !== -1 && firstH2 < firstH3, `${relative(ROOT, f)} uses h3 before h2`);
  }
});

test("every page exports metadata or generateMetadata (title, and noindex where private)", () => {
  for (const f of pages.filter((x) => x.endsWith("page.tsx"))) {
    const s = read(f);
    assert.ok(/export const metadata|export async function generateMetadata/.test(s), `${relative(ROOT, f)} has no metadata`);
  }
});

test("private pages are noindex", () => {
  const privatePrefixes = ["admin", "account", "org", "lead", "book", "consent", "login", "verify-email", "unsubscribed"];
  for (const f of pages.filter((x) => x.endsWith("page.tsx"))) {
    const rel = relative(APP, f).split(sep);
    if (privatePrefixes.includes(rel[0])) assert.match(read(f), /index:\s*false/, `${relative(ROOT, f)} should be noindex`);
  }
});

test("no tokens or personal data in localStorage/sessionStorage", () => {
  for (const f of files) assert.ok(!/localStorage|sessionStorage/.test(read(f).replace(/\/\/.*$/gm, "").replace(/\/\*[\s\S]*?\*\//g, "")), `${relative(ROOT, f)} uses web storage`);
});

test("dangerouslySetInnerHTML is used only by JsonLd (with escaping)", () => {
  for (const f of files) {
    if (f.endsWith("JsonLd.tsx")) continue;
    assert.ok(!/dangerouslySetInnerHTML/.test(read(f)), `${relative(ROOT, f)} injects raw HTML`);
  }
});

test("no eval or new Function", () => {
  for (const f of files) assert.ok(!/\beval\(|new Function\(/.test(read(f)), `${relative(ROOT, f)} uses eval`);
});

test("only safe values are exposed to the browser via NEXT_PUBLIC_", () => {
  const allowed = new Set(["NEXT_PUBLIC_SITE_URL", "NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION"]);
  for (const f of files) for (const m of read(f).matchAll(/NEXT_PUBLIC_[A-Z_]+/g)) assert.ok(allowed.has(m[0]), `${relative(ROOT, f)} exposes ${m[0]}`);
  for (const line of read(join(ROOT, ".env.example")).split("\n")) {
    const key = line.split("=")[0].trim();
    if (key.startsWith("NEXT_PUBLIC_")) assert.ok(allowed.has(key), `.env.example exposes ${key}`);
  }
});

test("server-only modules are never imported by client components", () => {
  for (const f of files) {
    const s = read(f);
    if (!/^["']use client["']/.test(s.trimStart())) continue;
    assert.ok(!/from ["']@\/lib\/server\//.test(s), `${relative(ROOT, f)} (client) imports server code`);
    assert.ok(!/from ["']node:/.test(s), `${relative(ROOT, f)} (client) imports a Node module`);
  }
});

test("every lib/server module is marked server-only", () => {
  for (const f of files.filter((x) => x.includes(`${sep}lib${sep}server${sep}`))) {
    assert.match(read(f), /import "server-only"/, `${relative(ROOT, f)} is missing import "server-only"`);
  }
});

test("every API route goes through the api() wrapper (auth, CSRF, rate limits, validation)", () => {
  // Provider webhooks are the deliberate exceptions: no session, raw-body HMAC check instead.
  const exceptions = [`payments${sep}paystack${sep}webhook${sep}route.ts`, `identity${sep}webhook${sep}route.ts`];
  for (const f of files.filter((x) => x.includes(`${sep}api${sep}`) && x.endsWith("route.ts") && !exceptions.some((e) => x.endsWith(e)))) {
    const s = read(f);
    for (const m of s.matchAll(/export const (GET|POST|PUT|PATCH|DELETE)\s*=\s*(\w+)/g)) {
      assert.equal(m[2], "api", `${relative(ROOT, f)} ${m[1]} is not wrapped in api()`);
    }
    assert.ok(!/export (async )?function (GET|POST|PUT|PATCH|DELETE)/.test(s), `${relative(ROOT, f)} exports a bare handler`);
  }
});

test("the webhook verifies its signature", () => {
  const s = read(join(APP, "api", "v1", "payments", "paystack", "webhook", "route.ts"));
  assert.match(s, /verifyPaystackSignature\(raw/);
  assert.match(s, /verifyPayment\(/);
});

test("the ID-check webhook verifies its signature and re-fetches the result", () => {
  const s = read(join(APP, "api", "v1", "identity", "webhook", "route.ts"));
  assert.match(s, /verifyIdentityWebhook\(raw/);
  assert.match(s, /finalizeIdCheck\(/);
  const id = read(join(SRC, "lib", "server", "identity.ts"));
  assert.match(id, /provider\(\)\.getResult\(/, "finalizeIdCheck must re-fetch the result from the provider");
});

test("the NIN is only handled by identity.ts and the validation schemas", () => {
  // Server code, routes and the database layer must never name the NIN, so it
  // can't be stored, logged or returned by accident. (Form inputs post it
  // straight to the ID-check endpoints.)
  // redact.ts is the log scrubber: it lists "nin" as a key to remove.
  const allowed = [join(SRC, "lib", "server", "identity.ts"), join(SRC, "lib", "validation.ts"), join(SRC, "lib", "core", "redact.ts")];
  // Page copy may say "NIN" in words; only server logic, routes and the DB layer are checked.
  const serverDirs = [join(SRC, "lib", "server"), join(SRC, "lib", "core"), join(APP, "api"), join(SRC, "middleware.ts")];
  const serverSide = files.filter((f) => !allowed.includes(f) && serverDirs.some((d) => f.startsWith(d)));
  for (const f of serverSide) {
    const code = read(f).replace(/\/\/.*$/gm, "").replace(/\/\*[\s\S]*?\*\//g, "");
    // (?<!\$) skips MongoDB's $nin ("not in") operator.
    assert.ok(!/(?<!\$)\bnin\b/i.test(code), `${relative(ROOT, f)} mentions the NIN outside identity.ts`);
  }
  const id = read(join(SRC, "lib", "server", "identity.ts"));
  assert.ok(!/log\.\w+\([^)]*\bnin\b/i.test(id), "identity.ts must not log the NIN");
  assert.ok(!/ninIndex:\s*details\.nin\b/.test(id), "the NIN is stored only as a keyed hash");
  const db = read(join(SRC, "lib", "server", "db.ts"));
  assert.ok(!/^\s*nin\s*[?:]/m.test(db), "no raw NIN field in database types");
});

test("admin navigation includes the guardian checks queue", () => {
  const shell = read(join(APP, "admin", "AdminShell.tsx"));
  assert.match(shell, /href: "\/admin\/guardians"[^}]*"safety:manage"/);
});

test("admin API routes require a permission", () => {
  for (const f of files.filter((x) => x.includes(`${sep}api${sep}v1${sep}admin${sep}`) && x.endsWith("route.ts"))) {
    for (const m of read(f).matchAll(/api\(\{([^}]*)\}/g)) assert.match(m[1], /permission:/, `${relative(ROOT, f)} has an admin route without a permission`);
  }
});

test("protected pages call requirePage (server-side guard)", () => {
  for (const f of pages.filter((x) => x.endsWith("page.tsx"))) {
    const rel = relative(APP, f).split(sep);
    if (["account", "org", "lead", "book"].includes(rel[0]) || (rel[0] === "admin" && rel[1] !== "verify")) {
      assert.match(read(f), /requirePage\(/, `${relative(ROOT, f)} is not guarded`);
    }
  }
});

test("images always have alt text (next/image only via <Img>, no bare <img>)", () => {
  for (const f of files.filter((x) => x.endsWith(".tsx"))) {
    const s = read(f);
    assert.ok(!/<img[\s>]/.test(s), `${relative(ROOT, f)} uses a bare <img>`);
    if (!f.endsWith("Img.tsx")) assert.ok(!/from ["']next\/image["']/.test(s), `${relative(ROOT, f)} uses next/image directly; use <Img>`);
  }
});

test("consent checkboxes are never pre-ticked", () => {
  // Staff screens (src/app/admin) show saved settings, so they're excluded.
  // Allowed: inputs bound to the person's own saved choice or form state
  // (e.g. a Lead's listing formats), never a consent box.
  for (const f of files.filter((x) => x.endsWith(".tsx") && !x.includes(`${sep}app${sep}admin${sep}`))) {
    for (const m of read(f).matchAll(/<input[^>]*type="checkbox"[^>]*>/g)) {
      assert.ok(!/defaultChecked(?!=\{q\.teens)|\bchecked(?!=\{(?:on|under18|offerVirtual|offerPhysical|afterVirtual)\})/.test(m[0]), `${relative(ROOT, f)} has a pre-ticked checkbox: ${m[0]}`);
    }
  }
});

test("no unsupported claims or fake social proof in page copy", () => {
  const banned = /\b(#1|number one|best in|world-class|guaranteed|100% safe|trusted by \d|\d+[,\d]*\+? (happy )?(users|customers|students))\b/i;
  for (const f of pages) assert.ok(!banned.test(read(f)), `${relative(ROOT, f)} contains an unsupported claim`);
});

test("internal links point to pages that exist", () => {
  const routes = new Set<string>();
  for (const f of pages.filter((x) => x.endsWith("page.tsx"))) {
    const rel = relative(APP, f).split(sep).slice(0, -1).join("/");
    routes.add("/" + rel);
  }
  const dynamicRoutes = [...routes].filter((r) => r.includes("[")).map((r) => new RegExp("^" + r.replace(/\[[^\]]+\]/g, "[^/]+") + "$"));
  const special = new Set(["/robots.txt", "/sitemap.xml"]);
  for (const f of files.filter((x) => x.endsWith(".tsx"))) {
    for (const m of read(f).matchAll(/href=["'](\/[^"'#?]*)/g)) {
      const path = m[1].replace(/\/$/, "") || "/";
      if (path.startsWith("/api/") || special.has(path)) continue;
      const okRoute = routes.has(path === "/" ? "/" : path) || (path === "/" && routes.has("/")) || dynamicRoutes.some((r) => r.test(path));
      assert.ok(okRoute || existsSync(join(ROOT, "public", path)), `${relative(ROOT, f)} links to missing page ${path}`);
    }
  }
});

test("route files only export HTTP handlers and route config (Next.js rule)", () => {
  const allowed = new Set(["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS", "dynamic", "runtime", "revalidate", "fetchCache", "preferredRegion", "maxDuration"]);
  for (const f of files.filter((x) => x.endsWith(`${sep}route.ts`))) {
    for (const m of read(f).matchAll(/export\s+(?:async\s+)?(?:const|function|let|class)\s+(\w+)/g)) {
      assert.ok(allowed.has(m[1]), `${relative(ROOT, f)} exports ${m[1]}`);
    }
  }
});

test("every admin page is listed in the admin navigation or reachable from it", () => {
  const shell = read(join(APP, "admin", "AdminShell.tsx"));
  for (const f of pages.filter((x) => x.includes(`${sep}app${sep}admin${sep}`) && x.endsWith("page.tsx"))) {
    const route = "/" + relative(APP, f).split(sep).slice(0, -1).join("/");
    if (route.includes("[") || route === "/admin/verify") continue;
    assert.ok(shell.includes(`"${route}"`), `${route} is missing from the admin navigation`);
  }
});

test("the Refund Policy page states the same thresholds as refundFor()", () => {
  const page = read(join(APP, "legal", "refunds", "page.tsx"));
  const money = read(join(SRC, "lib", "core", "money.ts"));
  assert.match(money, /format === "virtual" \? 24 : 72/);
  assert.match(page, /in-person day 72 hours or more/);
  assert.match(page, /virtual session 24 hours or more/);
});
