import { api, ok } from "@/lib/server/http";
import { buildSitemap, currentSitemap } from "@/lib/server/sitemap";
import { audit } from "@/lib/server/audit";

export const GET = api({ auth: "required", permission: "seo:manage", rate: "read" }, async () => {
  const s = await currentSitemap();
  return ok({ builtAt: s?.builtAt ?? null, urlCount: s?.urlCount ?? 0 });
});

// The "Rebuild sitemap" button in Admin > SEO.
export const POST = api({ auth: "required", permission: "seo:manage", rate: "write" }, async (ctx) => {
  const result = await buildSitemap(ctx.actor!.id);
  await audit({ actorId: ctx.actor!.id, action: "seo.sitemap_rebuilt", targetType: "sitemap", meta: { urlCount: result.urlCount } });
  return ok({ ok: true, ...result });
});
