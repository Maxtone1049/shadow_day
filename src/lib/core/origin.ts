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
