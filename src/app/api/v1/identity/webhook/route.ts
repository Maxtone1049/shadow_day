import { NextResponse, type NextRequest } from "next/server";
import { log } from "@/lib/server/logger";
import { verifyIdentityWebhook, finalizeIdCheck } from "@/lib/server/identity";

// Not wrapped in api(): called by the ID provider's servers, with no session.
// 1. HMAC over the exact raw body, compared in constant time.
// 2. The body is only used for the reference; the result is re-fetched from
//    the provider server-to-server before anything changes.
export async function POST(req: NextRequest) {
  const raw = await req.text();
  if (raw.length > 50_000) return new NextResponse(null, { status: 413 });
  if (!verifyIdentityWebhook(raw, req.headers.get("x-identity-signature"))) {
    log.warn("Rejected ID webhook with bad signature");
    return new NextResponse(null, { status: 401 });
  }
  let ref: unknown;
  try {
    ref = (JSON.parse(raw) as { providerRef?: unknown }).providerRef;
  } catch {
    return new NextResponse(null, { status: 400 });
  }
  if (typeof ref === "string") await finalizeIdCheck(ref);
  return NextResponse.json({ ok: true });
}
