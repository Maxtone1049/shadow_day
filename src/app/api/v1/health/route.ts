import { api, ok } from "@/lib/server/http";

// Liveness check for the hosting platform. Reveals nothing about versions or internals.
export const GET = api({ auth: "none", rate: "read" }, async () => ok({ ok: true }));
