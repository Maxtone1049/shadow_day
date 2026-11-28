import { api, ok } from "@/lib/server/http";
import { activeCities, activeCareers } from "@/lib/server/settings";

// Active cities and career suggestions (Admin › Careers and cities), for the apps.
export const GET = api({ auth: "none", rate: "read" }, async () => ok({ cities: await activeCities(), careers: await activeCareers() }));
