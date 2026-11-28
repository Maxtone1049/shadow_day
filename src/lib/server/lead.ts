import "server-only";
import { C, db } from "./db";
import { forbidden, ApiError } from "./http";
import { activeCities } from "./settings";
import { isDateKey } from "@/lib/core/platform";
import type { listingSchema } from "@/lib/validation";
import type { Actor } from "@/lib/core/rbac";

/** Latest Lead application for a person (or null). */
export async function latestApplication(userId: string) {
  return (await C.leadApps()).find({ userId }).sort({ createdAt: -1 }).limit(1).toArray().then((r) => r[0] ?? null);
}

/** Leads, and applicants whose application is still open, can manage listings. */
export async function assertCanHost(actor: Actor) {
  if (actor.roles.includes("lead")) return { approved: true, teensApproved: (await latestApplication(actor.id))?.teensApproved ?? false };
  const app = await latestApplication(actor.id);
  if (!app || !["pending", "info_requested"].includes(app.status)) throw forbidden();
  return { approved: false, teensApproved: false };
}

/** Uploads must belong to the person and be of the expected kind. */
export async function assertOwnUpload(userId: string, uploadId: string, purpose: string): Promise<boolean> {
  const f = await (await db()).collection("uploads.files").findOne({ _id: uploadId as never, "metadata.ownerId": userId, "metadata.purpose": purpose });
  return !!f;
}

/** Validated, normalised listing fields from the editor. */
export async function buildListingFields(userId: string, input: ReturnType<typeof listingSchema.parse>) {
  const cities = await activeCities();
  if (!cities.some((c) => c.slug === input.city)) throw Object.assign(new ApiError(400, "Choose a city from the list.", "bad_request"), { fields: { city: "Choose a city from the list." } });
  if (input.photoUploadId && !(await assertOwnUpload(userId, input.photoUploadId, "listingPhoto"))) throw new ApiError(400, "Upload the photo again.", "bad_request");
  const today = new Date().toISOString().slice(0, 10);
  const dates = [...new Set(input.unavailableDates.filter((d) => isDateKey(d) && d >= today))].sort();
  return {
    title: input.title,
    career: input.career,
    area: input.area,
    city: input.city,
    summary: input.summary,
    timeline: input.timeline,
    task: input.task,
    // Virtual-only listings store the virtual price here too, so cards and
    // sorting show a real price; priceFor() still only offers listed formats.
    priceMinor: input.formats.includes("physical") ? input.priceMinor : (input.virtualPriceMinor ?? 0),
    maxGuests: input.maxGuests,
    formats: [...new Set(input.formats)],
    virtualPriceMinor: input.formats.includes("virtual") ? input.virtualPriceMinor : null,
    virtualMinutes: input.formats.includes("virtual") ? input.virtualMinutes : null,
    ...(input.formats.includes("physical") && input.venueType ? { venueType: input.venueType } : {}),
    inPersonAfterVirtual: input.inPersonAfterVirtual,
    photo: input.photoUploadId ? { uploadId: input.photoUploadId, alt: input.photoAlt } : null,
    unavailableDates: dates,
  };
}

