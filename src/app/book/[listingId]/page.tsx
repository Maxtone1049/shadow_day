import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { z } from "zod";
import { requirePage } from "@/lib/server/current";
import { listingsRepo } from "@/lib/server/repo";
import BookForm, { type FormatOption } from "./BookForm";
import { formatsOf, priceFor, minutesFor } from "@/lib/core/formats";
import { hybridUnlockFor } from "@/lib/server/hybrid";
import { canBook, verificationLevelOf, guardianLevelOf } from "@/lib/core/eligibility";
import { latestApplication } from "@/lib/server/lead";
import { guardianCallDone } from "@/lib/server/guardians";

export const metadata: Metadata = { title: "Book your shadow day", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function BookPage({ params }: { params: Promise<{ listingId: string }> }) {
  const { listingId } = await params;
  if (!z.string().uuid().safeParse(listingId).success) notFound();
  const { user } = await requirePage({ next: `/book/${listingId}` });
  const l = await listingsRepo.publicById(listingId);
  if (!l) notFound();
  const minor = user.ageBand === "15-17";
  // Same rules the server enforces on booking; shown here so people know what to do next.
  const [leadTeenApproved, callDone, hybridOf] = await Promise.all([
    minor ? latestApplication(l.leadUserId).then((a) => a?.teensApproved ?? false) : false,
    minor ? guardianCallDone(user._id) : false,
    hybridUnlockFor(user._id, l.leadUserId),
  ]);
  const options: FormatOption[] = formatsOf(l).flatMap((format) => {
    const priceMinor = priceFor(l, format);
    if (priceMinor === null) return [];
    const e = canBook({
      ageBand: user.ageBand,
      verificationLevel: verificationLevelOf(user),
      guardianLevel: guardianLevelOf(user),
      format,
      leadTeenApproved,
      venueType: l.venueType,
      guardianCallDone: callDone,
    });
    let nextStep = e.ok ? null : e.nextStep;
    if (!nextStep && format === "physical" && l.inPersonAfterVirtual && !hybridOf) nextStep = "This Lead hosts in person after a virtual session together. Book the virtual session first.";
    return [{
      format,
      priceMinor,
      minutes: minutesFor(l, format),
      needs: format === "virtual" ? "Join by video from Shadowday. Full refund up to 24 hours before." : minor ? "Guardian ID check and payment by your parent or guardian. Full refund up to 72 hours before." : "ID check needed. Full refund up to 72 hours before.",
      nextStep,
      verifyLink: !minor && !e.ok && e.reason === "id_required",
    }];
  });
  return (
    <div className="container section narrow stack" style={{ maxWidth: 600, gap: 20 }}>
      <Link href={`/careers/${l.slug}`}>← Back to {l.title}</Link>
      <h1>Book: {l.title}</h1>
      {!user.emailVerifiedAt ? <p className="alert alert-error" role="alert">Please <Link href="/verify-email">verify your email</Link> before booking.</p> : null}
      {minor && !l.acceptsTeens ? (
        <p className="alert alert-error" role="alert">This Lead hosts adults only. <Link href="/careers?teens=1">See teen-friendly days</Link>.</p>
      ) : (
        <BookForm listingId={l._id} minor={minor} currency={l.currency} options={options} />
      )}
    </div>
  );
}
