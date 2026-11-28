import { z } from "zod";
import { api, ok } from "@/lib/server/http";
import { uuidParam } from "@/lib/server/features";
import { publicReviews } from "@/lib/server/reviews";

// Public reviews for a listing: only real reviews from completed days, newest
// first, never edited. The private career-fit score is not included.
export const GET = api({ auth: "none", rate: "read" }, async (ctx) => {
  const id = uuidParam(ctx.params.id);
  const page = z.coerce.number().int().min(1).max(50).catch(1).parse(ctx.req.nextUrl.searchParams.get("page") ?? "1");
  return ok({ items: await publicReviews(id, page), page });
});
