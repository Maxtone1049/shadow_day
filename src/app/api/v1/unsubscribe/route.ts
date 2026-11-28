import { NextResponse } from "next/server";
import { api } from "@/lib/server/http";
import { C } from "@/lib/server/db";
import { verifySignedValue } from "@/lib/core/tokens";
import { env } from "@/lib/server/env";

type Unsub = { uid: string; list: "marketing" | "drops" };

async function unsubscribe(token: string): Promise<boolean> {
  const data = verifySignedValue<Unsub>(env().SIGNING_SECRET, token);
  if (!data) return false;
  await (await C.users()).updateOne({ _id: data.uid }, { $set: { marketingOptIn: false, marketingOptInAt: null, updatedAt: new Date() } });
  return true;
}

// One-click unsubscribe (RFC 8058): mail apps POST here directly.
export const POST = api({ auth: "none", rate: "publicForm" }, async (ctx) => {
  const done = await unsubscribe(ctx.req.nextUrl.searchParams.get("t") ?? "");
  return NextResponse.json({ ok: done }, { status: done ? 200 : 400 });
});

// Clicking the link in the email unsubscribes immediately, no sign-in needed.
export const GET = api({ auth: "none", rate: "publicForm" }, async (ctx) => {
  const done = await unsubscribe(ctx.req.nextUrl.searchParams.get("t") ?? "");
  return NextResponse.redirect(new URL(done ? "/unsubscribed" : "/unsubscribed?error=1", env().APP_ORIGIN));
});
