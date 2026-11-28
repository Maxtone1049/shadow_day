// Cross-site request forgery protection for cookie-authenticated requests.
// Browsers send Origin (and Sec-Fetch-Site) on state-changing requests. We only
// accept them when they come from our own site. Requests that authenticate
// with a Bearer token (the mobile app) are not affected by CSRF because the
// browser never attaches that token automatically.

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

export type OriginCheckInput = {
  method: string;
  origin: string | null;
  secFetchSite: string | null;
  usesCookieAuth: boolean;
  allowedOrigins: string[];
};

export function isRequestOriginAllowed(input: OriginCheckInput): boolean {
  if (SAFE_METHODS.has(input.method.toUpperCase())) return true;
  if (!input.usesCookieAuth) return true;
  if (input.origin) {
    return input.allowedOrigins.includes(input.origin);
  }
  // Older browsers may omit Origin; fall back to Fetch Metadata.
  return input.secFetchSite === "same-origin";
}

/** CORS: returns the origin to echo back, or null to send no CORS headers at all. */
export function corsOriginFor(origin: string | null, allowedOrigins: string[]): string | null {
  if (!origin) return null;
  return allowedOrigins.includes(origin) ? origin : null;
}

// Turns a configured site address into a clean origin ("https://host[:port]").
// Hosting dashboards make it easy to paste "example.com", "https://example.com/",
// a value wrapped in quotes or one with stray spaces; all of those are accepted.
// Returns null when the value can't be read as a web address, so callers can
// fall back instead of crashing every request. Safe for the edge runtime.
export function normalizeOrigin(raw: string | undefined | null): string | null {
  if (!raw) return null;
  let v = raw.trim().replace(/^["']+|["']+$/g, "").trim();
  if (!v) return null;
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(v)) v = `https://${v}`;
  try {
    const u = new URL(v);
    if (u.protocol !== "https:" && u.protocol !== "http:") return null;
    if (!u.hostname) return null;
    return u.origin;
  } catch {
    return null;
  }
}
