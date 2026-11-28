// Broken-link checker. Crawls a running site from the home page and the
// sitemap, follows internal links and reports any that don't return 2xx/3xx.
//   BASE_URL=http://localhost:3000 npm run check:links
// Exits with code 1 if any broken link is found (use it in CI after `next start`).

const BASE = (process.env.BASE_URL ?? "http://localhost:3000").replace(/\/$/, "");
const MAX_PAGES = Number(process.env.MAX_PAGES ?? 500);
const origin = new URL(BASE).origin;

const queue = new Set(["/"]);
const seen = new Map(); // path -> status
const foundOn = new Map(); // path -> first page that linked to it

async function fromSitemap() {
  try {
    const res = await fetch(`${BASE}/sitemap.xml`);
    const xml = await res.text();
    for (const m of xml.matchAll(/<loc>([^<]+)<\/loc>/g)) {
      const u = new URL(m[1]);
      queue.add(u.pathname);
      foundOn.set(u.pathname, "sitemap.xml");
    }
  } catch (e) {
    console.warn("Could not read sitemap.xml:", e.message);
  }
}

function linksIn(html, from) {
  const out = [];
  for (const m of html.matchAll(/<a\s[^>]*href="([^"]+)"/g)) {
    const href = m[1].replace(/&amp;/g, "&");
    if (href.startsWith("mailto:") || href.startsWith("tel:") || href.startsWith("#")) continue;
    try {
      const u = new URL(href, BASE + from);
      if (u.origin !== origin) continue;
      if (u.pathname.startsWith("/api/")) continue;
      out.push(u.pathname);
    } catch {
      out.push(`INVALID:${href}`);
    }
  }
  return out;
}

await fromSitemap();
while (queue.size && seen.size < MAX_PAGES) {
  const [path] = queue;
  queue.delete(path);
  if (seen.has(path)) continue;
  if (path.startsWith("INVALID:")) {
    seen.set(path, "invalid");
    continue;
  }
  let status = 0;
  let html = "";
  try {
    const res = await fetch(BASE + path, { redirect: "manual" });
    status = res.status;
    if (res.headers.get("content-type")?.includes("text/html")) html = await res.text();
  } catch {
    status = 0;
  }
  seen.set(path, status);
  for (const link of linksIn(html, path)) {
    if (!seen.has(link)) {
      queue.add(link);
      if (!foundOn.has(link)) foundOn.set(link, path);
    }
  }
}

const broken = [...seen].filter(([, s]) => s === "invalid" || s === 0 || s >= 400);
console.log(`Checked ${seen.size} pages.`);
if (broken.length) {
  console.error("Broken links:");
  for (const [p, s] of broken) console.error(`  ${s}  ${p}  (linked from ${foundOn.get(p) ?? "?"})`);
  process.exit(1);
}
console.log("No broken links.");
