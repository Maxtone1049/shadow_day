import { z } from "zod";
import { api, ok, notFound } from "@/lib/server/http";
import { listingsRepo } from "@/lib/server/repo";

export const GET = api({ auth: "none", rate: "read" }, async (ctx) => {
  const id = z.string().uuid().safeParse(ctx.params.id);
  if (!id.success) throw notFound();
  const listing = await listingsRepo.publicById(id.data);
  if (!listing) throw notFound();
  const { leadUserId: _omit, ...publicFields } = listing;
  return ok({ listing: publicFields });
});
