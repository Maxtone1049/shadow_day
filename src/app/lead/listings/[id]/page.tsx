import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { requirePage } from "@/lib/server/current";
import { C } from "@/lib/server/db";
import { latestApplication } from "@/lib/server/lead";
import { activeCities, activeCareers } from "@/lib/server/settings";
import LeadNav from "../../LeadNav";
import ListingEditor from "./ListingEditor";
import { formatsOf } from "@/lib/core/formats";

export const metadata: Metadata = { title: "Edit listing", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

// /lead/listings/new creates; /lead/listings/<id> edits your own listing.
export default async function EditListing({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const isNew = id === "new";
  if (!isNew && !z.string().uuid().safeParse(id).success) notFound();
  const { actor } = await requirePage({ next: `/lead/listings/${id}` });
  const approved = actor.roles.includes("lead");
  if (!approved) {
    const app = await latestApplication(actor.id);
    if (!app || !["pending", "info_requested"].includes(app.status)) redirect("/lead/apply");
  }
  const listing = isNew ? null : await (await C.listings()).findOne({ _id: id, leadUserId: actor.id });
  if (!isNew && !listing) notFound();
  const [cities, careers] = await Promise.all([activeCities(), activeCareers()]);
  return (
    <div className="container section narrow stack" style={{ gap: 24 }}>
      <LeadNav current="/lead/listings" approved={approved} />
      <h1>{isNew ? "Create a listing" : `Edit: ${listing!.title}`}</h1>
      <ListingEditor
        listingId={isNew ? null : listing!._id}
        cities={cities}
        careers={careers}
        initial={listing ? {
          title: listing.title, career: listing.career, area: listing.area, city: listing.city, summary: listing.summary,
          timeline: listing.timeline, task: listing.task, priceMinor: listing.priceMinor, maxGuests: listing.maxGuests,
          photoUploadId: listing.photo?.uploadId ?? null, photoAlt: listing.photo?.alt ?? "", unavailableDates: listing.unavailableDates ?? [],
          formats: formatsOf(listing), virtualPriceMinor: listing.virtualPriceMinor ?? null, virtualMinutes: listing.virtualMinutes ?? null,
          venueType: listing.venueType ?? null, inPersonAfterVirtual: listing.inPersonAfterVirtual ?? false,
        } : null}
      />
    </div>
  );
}
