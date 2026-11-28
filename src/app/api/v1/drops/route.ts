import { api, ok } from "@/lib/server/http";
import { currentDrop } from "@/lib/server/drops";

// The current Shadow Drop for the app's Discover screen.
export const GET = api({ auth: "none", rate: "read" }, async () => ok({ drop: await currentDrop() }));
