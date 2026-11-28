import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";
import { requirePage } from "@/lib/server/current";
import { C } from "@/lib/server/db";
import { listingTitles, STATUS_LABEL, formatDay } from "@/lib/server/views";
import { formatMoney } from "@/lib/core/money";
import MessageThread from "@/components/MessageThread";
import ReportButton from "@/components/ReportButton";
import LeadNav from "../../LeadNav";
import CheckIn from "../../CheckIn";
import ReviewReply from "./ReviewReply";
import HostAgain from "./HostAgain";
import { canReview } from "@/lib/core/platform";
import { FORMAT_LABEL } from "@/lib/core/formats";
import LeadCancel from "./LeadCancel";

export const metadata: Metadata = { title: "Hosting day", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function LeadBooking({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!z.string().uuid().safeParse(id).success) notFound();
  const { actor } = await requirePage({ lead: true, next: `/lead/bookings/${id}` });
  // Record-level check: only the Lead hosting this booking.
  const b = await (await C.bookings()).findOne({ _id: id, leadUserId: actor.id }, { projection: { checkInCodeHash: 0, checkInCodeEnc: 0 } });
  if (!b) notFound();
  const [titles, review, guest] = await Promise.all([
    listingTitles([b]),
    (await C.reviews()).findOne({ bookingId: b._id, hiddenAt: null }, { projection: { careerFit: 0 } }),
    b.guestUserId ? (await C.users()).findOne({ _id: b.guestUserId }, { projection: { firstName: 1, ageBand: 1 } }) : null,
  ]);
  return (
    <div className="container section narrow stack" style={{ gap: 24 }}>
      <LeadNav current="/lead" />
      <Link href="/lead">← Hosting</Link>
      <h1>{titles.get(b.listingId)?.title ?? "Shadow day"}</h1>
      <p className="muted">{FORMAT_LABEL[b.format ?? "physical"]}{b.hybridOf ? " (after a virtual session)" : ""} · {formatDay(b.startsAt)} · {STATUS_LABEL[b.status]} · {b.groupSize > 1 ? `group of ${b.groupSize}` : guest ? `${guest.firstName}${guest.ageBand === "15-17" ? " (15–17, guardian approved)" : ""}` : "1 guest"} · you receive {formatMoney(b.leadReceivesMinor, b.currency)}</p>
      {b.status === "confirmed" ? <section aria-labelledby="ci-h" className="stack"><h2 id="ci-h">Check in</h2><CheckIn bookingId={b._id} reference={b.reference} /></section> : null}
      <section aria-labelledby="msg-h" id="messages">
        <h2 id="msg-h">Messages</h2>
        <MessageThread bookingId={b._id} />
      </section>
      {review ? (
        <section aria-labelledby="rv-h" className="stack">
          <h2 id="rv-h">Review</h2>
          <p style={{ margin: 0 }}><strong>{review.rating} out of 5</strong>{review.text ? `: “${review.text}”` : ""}</p>
          {review.leadReply ? <p style={{ margin: 0 }}><strong>Your reply:</strong> {review.leadReply}</p> : <ReviewReply reviewId={review._id} />}
          <ReportButton targetType="review" targetId={review._id} label="Report this review" />
        </section>
      ) : null}
      {b.guestUserId && canReview(b, Date.now()) ? (
        <section aria-labelledby="again-h" className="stack">
          <h2 id="again-h">Host again?</h2>
          <HostAgain bookingId={b._id} current={b.leadWouldHostAgain ?? null} />
        </section>
      ) : null}
      {["confirmed", "pending_consent"].includes(b.status) ? (
        <section aria-labelledby="cx-h" className="stack">
          <h2 id="cx-h">Can&apos;t host?</h2>
          <p>Cancelling gives your guest a full refund. Frequent cancellations can pause your listing.</p>
          <LeadCancel bookingId={b._id} />
        </section>
      ) : null}
      {b.guestUserId ? <ReportButton targetType="user" targetId={b.guestUserId} label="Report a problem with this guest" /> : null}
    </div>
  );
}
