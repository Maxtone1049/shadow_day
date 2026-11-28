import "server-only";
import { C, type SettingsDoc, type CatalogDoc } from "./db";

const DEFAULTS: SettingsDoc = {
  _id: "platform",
  bookingsPaused: false,
  signupsPaused: false,
  bannerMessage: "",
  minNoticeHours: 24,
  updatedBy: null,
  updatedAt: new Date(0),
};

/** Platform settings (Admin › Platform settings). Cached for 30 seconds per server instance. */
let cache: { at: number; value: SettingsDoc } | null = null;
export async function getSettings(): Promise<SettingsDoc> {
  if (cache && Date.now() - cache.at < 30_000) return cache.value;
  const doc = await (await C.settings()).findOne({ _id: "platform" });
  const value = { ...DEFAULTS, ...(doc ?? {}) };
  cache = { at: Date.now(), value };
  return value;
}
export function clearSettingsCache() {
  cache = null;
}

const DEFAULT_CITIES: Pick<CatalogDoc, "slug" | "name">[] = [
  { slug: "lagos", name: "Lagos" },
  { slug: "abuja", name: "Abuja" },
];

/** Active cities (Admin › Careers and cities). Falls back to Lagos and Abuja before any are set. */
export async function activeCities(): Promise<{ slug: string; name: string }[]> {
  try {
    const rows = await (await C.catalog()).find({ kind: "city", active: true }).sort({ name: 1 }).toArray();
    return rows.length ? rows.map((r) => ({ slug: r.slug, name: r.name })) : DEFAULT_CITIES;
  } catch {
    return DEFAULT_CITIES;
  }
}

export async function activeCareers(): Promise<string[]> {
  try {
    const rows = await (await C.catalog()).find({ kind: "career", active: true }).sort({ name: 1 }).limit(500).toArray();
    return rows.map((r) => r.name);
  } catch {
    return [];
  }
}
