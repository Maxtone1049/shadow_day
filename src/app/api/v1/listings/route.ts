import { api, ok, badRequest } from "@/lib/server/http";
import { listingsRepo } from "@/lib/server/repo";
import { searchSchema } from "@/lib/validation";

export const GET = api({ auth: "none", rate: "read" }, async (ctx) => {
  const parsed = searchSchema.safeParse(Object.fromEntries(ctx.req.nextUrl.searchParams));
  if (!parsed.success) throw badRequest("Invalid search.");
  const { q, city, teens, format, page } = parsed.data;
  const items = await listingsRepo.search({ text: q, city, teens: teens === "1", format, page });
  return ok({ items, page });
});
