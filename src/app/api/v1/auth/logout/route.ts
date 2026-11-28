import { NextResponse } from "next/server";
import { api } from "@/lib/server/http";
import { destroySession, sessionCookieName } from "@/lib/server/session";

export const POST = api({ auth: "optional" }, async (ctx) => {
  if (ctx.token) await destroySession(ctx.token);
  const res = NextResponse.json({ ok: true });
  res.cookies.set(sessionCookieName(), "", { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 0 });
  return res;
});
