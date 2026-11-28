import "server-only";
import { NextResponse, type NextRequest } from "next/server";
import { randomUUID } from "node:crypto";
import type { ZodTypeAny, output } from "zod";
import { allowedOrigins, isProd } from "./env";
import { log } from "./logger";
import { rateStore } from "./ratelimit-store";
import { resolveSession, actorFrom, sessionCookieName, needsMfa } from "./session";
import { checkRate, RULES } from "@/lib/core/ratelimit";
import { isRequestOriginAllowed } from "@/lib/core/origin";
import { can, type Actor, type Permission } from "@/lib/core/rbac";

export class ApiError extends Error {
  constructor(public status: number, public publicMessage: string, public code = "error") {
    super(publicMessage);
  }
}

/** 403 for a booking the person isn't eligible for yet, with what to do next. */
export const notEligible = (e: { reason: string; nextStep: string }) =>
  Object.assign(new ApiError(403, e.nextStep, e.reason), { nextStep: e.nextStep });

export const badRequest = (msg: string) => new ApiError(400, msg, "bad_request");
export const unauthorized = () => new ApiError(401, "Please sign in.", "unauthorized");
export const forbidden = () => new ApiError(403, "You don't have permission to do that.", "forbidden");
export const notFound = () => new ApiError(404, "Not found.", "not_found");

export type Ctx = {
  req: NextRequest;
  actor: Actor | null;
  token: string | null;
  ip: string;
  requestId: string;
  params: Record<string, string>;
  body: <S extends ZodTypeAny>(schema: S) => Promise<output<S>>;
};

type Options = {
  /** "required": must be signed in. "optional": actor may be null. */
  auth: "required" | "optional" | "none";
  permission?: Permission;
  rate?: keyof typeof RULES;
  requireVerifiedEmail?: boolean;
  maxBodyBytes?: number;
};

const MAX_BODY = 64 * 1024;

function clientIp(req: NextRequest): string {
  // Production runs behind a proxy/CDN that overwrites these headers.
  const fwd = req.headers.get("x-forwarded-for");
  return (fwd?.split(",")[0] ?? req.headers.get("x-real-ip") ?? "0.0.0.0").trim().slice(0, 45);
}

function readToken(req: NextRequest): { token: string | null; viaCookie: boolean } {
  const auth = req.headers.get("authorization");
  if (auth?.startsWith("Bearer ")) return { token: auth.slice(7).trim(), viaCookie: false };
  const cookie = req.cookies.get(sessionCookieName())?.value ?? null;
  return { token: cookie, viaCookie: !!cookie };
}

function json(status: number, data: unknown, requestId: string): NextResponse {
  return NextResponse.json(data, {
    status,
    headers: { "Cache-Control": "no-store", "X-Request-Id": requestId },
  });
}

export function ok(data: unknown, status = 200) {
  return NextResponse.json(data, { status, headers: { "Cache-Control": "no-store" } });
}

/**
 * Every API route is wrapped in api(). In order, it: checks the request comes
 * from our own site (CSRF), applies the rate limit, resolves the session,
 * checks permissions on the server, validates the body, and turns any error
 * into a safe message (no stack traces or internals in production).
 */
export function api(opts: Options, handler: (ctx: Ctx) => Promise<Response>) {
  return async (req: NextRequest, route: { params: Promise<Record<string, string>> }) => {
    const requestId = randomUUID();
    try {
      const { token, viaCookie } = readToken(req);
      if (
        !isRequestOriginAllowed({
          method: req.method,
          origin: req.headers.get("origin"),
          secFetchSite: req.headers.get("sec-fetch-site"),
          usesCookieAuth: viaCookie,
          allowedOrigins: allowedOrigins(),
        })
      ) {
        throw new ApiError(403, "Request blocked.", "bad_origin");
      }

      const ip = clientIp(req);
      let actor: Actor | null = null;
      if (opts.auth !== "none" && token) {
        const resolved = await resolveSession(token);
        if (resolved) actor = actorFrom(resolved.user, resolved.session);
      }

      if (opts.rate) {
        const key = `${opts.rate}:${actor?.id ?? ip}`;
        const rate = await checkRate(rateStore, key, RULES[opts.rate]);
        if (!rate.allowed) {
          const res = json(429, { error: "Too many requests. Please wait and try again.", code: "rate_limited" }, requestId);
          res.headers.set("Retry-After", String(rate.retryAfterSeconds));
          return res;
        }
      }

      if (opts.auth === "required" && !actor) throw unauthorized();
      if (actor?.suspended) throw new ApiError(403, "This account is suspended. Contact support.", "suspended");
      if (opts.requireVerifiedEmail && actor && !actor.emailVerified) {
        throw new ApiError(403, "Please verify your email address first.", "email_unverified");
      }
      if (opts.permission) {
        if (!actor) throw unauthorized();
        if (needsMfa(actor)) throw new ApiError(403, "Two-step verification required.", "mfa_required");
        if (!can(actor, opts.permission)) throw forbidden();
      }

      const params = (await route?.params) ?? {};
      const limit = opts.maxBodyBytes ?? MAX_BODY;
      const ctx: Ctx = {
        req,
        actor,
        token,
        ip,
        requestId,
        params,
        body: async <S extends ZodTypeAny>(schema: S): Promise<output<S>> => {
          const len = Number(req.headers.get("content-length") ?? "0");
          if (len > limit) throw new ApiError(413, "Request too large.", "too_large");
          const text = await req.text();
          if (text.length > limit) throw new ApiError(413, "Request too large.", "too_large");
          let data: unknown;
          try {
            data = text ? JSON.parse(text) : {};
          } catch {
            throw badRequest("Invalid JSON.");
          }
          const parsed = schema.safeParse(data);
          if (!parsed.success) {
            const fields = Object.fromEntries(parsed.error.issues.map((i) => [i.path.join(".") || "_", i.message]));
            throw Object.assign(badRequest("Please check the highlighted fields."), { fields });
          }
          return parsed.data;
        },
      };
      const res = await handler(ctx);
      res.headers.set("X-Request-Id", requestId);
      if (!res.headers.has("Cache-Control")) res.headers.set("Cache-Control", "no-store");
      return res;
    } catch (err) {
      if (err instanceof ApiError) {
        const body: Record<string, unknown> = { error: err.publicMessage, code: err.code };
        const fields = (err as ApiError & { fields?: unknown }).fields;
        if (fields) body.fields = fields;
        const nextStep = (err as ApiError & { nextStep?: unknown }).nextStep;
        if (typeof nextStep === "string") body.nextStep = nextStep;
        return json(err.status, body, requestId);
      }
      log.error("Unhandled API error", { requestId, path: req.nextUrl.pathname, err });
      return json(500, { error: "Something went wrong. Please try again.", code: "server_error", ...(isProd() ? {} : { debug: String(err) }) }, requestId);
    }
  };
}
