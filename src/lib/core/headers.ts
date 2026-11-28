// Security headers applied to every response by middleware.ts.

export function buildCsp(nonce: string, opts: { isDev: boolean; extraConnect?: string[] }): string {
  const connect = ["'self'", ...(opts.extraConnect ?? [])];
  const directives: Record<string, string[]> = {
    "default-src": ["'self'"],
    // 'strict-dynamic' + nonce: only scripts we render with the nonce can run.
    "script-src": ["'self'", `'nonce-${nonce}'`, "'strict-dynamic'", ...(opts.isDev ? ["'unsafe-eval'"] : [])],
    "style-src": ["'self'", "'unsafe-inline'"],
    "img-src": ["'self'", "data:", "blob:"],
    "font-src": ["'self'"],
    "connect-src": connect,
    "frame-src": ["https://checkout.paystack.com"],
    "frame-ancestors": ["'none'"],
    "form-action": ["'self'", "https://checkout.paystack.com"],
    "base-uri": ["'self'"],
    "object-src": ["'none'"],
    "manifest-src": ["'self'"],
    "worker-src": ["'self'", "blob:"],
  };
  const parts = Object.entries(directives).map(([k, v]) => `${k} ${v.join(" ")}`);
  if (!opts.isDev) parts.push("upgrade-insecure-requests");
  return parts.join("; ");
}

export function securityHeaders(csp: string, isProd: boolean): Record<string, string> {
  const h: Record<string, string> = {
    "Content-Security-Policy": csp,
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "Permissions-Policy": "camera=(), microphone=(), geolocation=(self), payment=(self), interest-cohort=()",
    "Cross-Origin-Opener-Policy": "same-origin",
    "Cross-Origin-Resource-Policy": "same-origin",
  };
  // HSTS forces HTTPS for two years, including subdomains. Only sent in production.
  if (isProd) h["Strict-Transport-Security"] = "max-age=63072000; includeSubDomains; preload";
  return h;
}

/** Pages that must never appear in search results. */
export const NOINDEX_PREFIXES = ["/admin", "/org", "/account", "/api", "/consent", "/login", "/signup", "/verify", "/book", "/lead"];

export function isNoIndexPath(pathname: string): boolean {
  return NOINDEX_PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}
