import { NextResponse, type NextRequest } from "next/server";
import { buildCsp, securityHeaders, isNoIndexPath } from "@/lib/core/headers";

// Runs before every page and API request:
//  - enforces HTTPS and one canonical host in production
//  - adds a per-request CSP nonce and the security headers
//  - sends people without a session cookie away from /admin, /org, /account, /lead
//  - marks private areas noindex for search engines
// IMPORTANT: this is only the first gate. Every protected page and API route
// checks the session and permissions again on the server (never trust
// middleware alone).

const PROTECTED = ["/admin", "/org", "/account", "/lead", "/book"];

function sessionCookie(req: NextRequest) {
  return req.cookies.get("__Host-sd_session")?.value ?? req.cookies.get("sd_session")?.value;
}

export function middleware(req: NextRequest) {
  const isProd = process.env.NODE_ENV === "production";
  const url = req.nextUrl;

  if (isProd) {
    const proto = req.headers.get("x-forwarded-proto");
    const canonicalHost = process.env.APP_ORIGIN ? new URL(process.env.APP_ORIGIN).host : null;
    if (proto === "http" || (canonicalHost && req.headers.get("host") !== canonicalHost)) {
      const target = new URL(url.pathname + url.search, process.env.APP_ORIGIN ?? `https://${req.headers.get("host")}`);
      return NextResponse.redirect(target, 308);
    }
  }

  if (PROTECTED.some((p) => url.pathname === p || url.pathname.startsWith(`${p}/`)) && !sessionCookie(req)) {
    const login = new URL("/login", req.url);
    login.searchParams.set("next", url.pathname);
    return NextResponse.redirect(login);
  }

  const nonce = btoa(crypto.randomUUID());
  const csp = buildCsp(nonce, { isDev: !isProd });
  const requestHeaders = new Headers(req.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("content-security-policy", csp);
  // Never let a client-supplied header reach internal middleware logic.
  requestHeaders.delete("x-middleware-subrequest");

  const res = NextResponse.next({ request: { headers: requestHeaders } });
  for (const [k, v] of Object.entries(securityHeaders(csp, isProd))) res.headers.set(k, v);
  // Private areas are never indexed; staging (ALLOW_INDEXING not "true") is never indexed at all.
  if (isNoIndexPath(url.pathname) || process.env.ALLOW_INDEXING !== "true") res.headers.set("X-Robots-Tag", "noindex, nofollow");
  return res;
}

export const config = {
  matcher: [
    // Everything except static files and images.
    { source: "/((?!_next/static|_next/image|favicon.ico|robots.txt|sitemap.xml|og-image.png|.*\\.(?:png|jpg|jpeg|webp|avif|ico)$).*)" },
  ],
};
