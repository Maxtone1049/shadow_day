// Sends the browser to the ID provider's hosted selfie page. Only https pages,
// or our own site (the staging mock), are followed.
export function goToIdCheck(sessionUrl: unknown): boolean {
  if (typeof sessionUrl !== "string") return false;
  try {
    const url = new URL(sessionUrl, window.location.origin);
    if (url.protocol !== "https:" && url.origin !== window.location.origin) return false;
    window.location.assign(url.toString());
    return true;
  } catch {
    return false;
  }
}
