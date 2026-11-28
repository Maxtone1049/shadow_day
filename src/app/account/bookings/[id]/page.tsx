import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { z } from "zod";
import { requirePage } from "@/lib/server/current";
import { bookingsRepo } from "@/lib/server/repo";
import { listingTitles, STATUS_LABEL, formatDay } from "@/lib/server/views";
import { FORMAT_LABEL, changeWindowHours } from "@/lib/core/formats";
import { unseal } from "@/lib/server/crypto";
import { formatMoney } from "@/lib/core/money";
import { BUSINESS } from "@/lib/business";
import CancelBooking from "./CancelBooking";
import SosButton from "./SosButton";
import MessageThread from "@/components/MessageThread";
import ReviewPanel from "@/components/ReviewPanel";
import DisputePanel from "@/components/DisputePanel";

export const metadata: Metadata = { title: "Your booking", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function BookingPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!z.string().uuid().safeParse(id).success) notFound();
  const { actor } = await requirePage({ next: `/account/bookings/${id}` });
  const b = await bookingsRepo.get(actor, id).catch(() => null);
  if (!b) notFound();
  const isGuestSide = b.guestUserId === actor.id || b.guardianUserId === actor.id;
  if (!isGuestSide) notFound();
  const showCode = ["confirmed", "checked_in"].includes(b.status);
  const code = showCode && b.checkInCodeEnc ? unseal(b.checkInCodeEnc) : null;
  const l = (await listingTitles([b])).get(b.listingId);
  const isDayOf = Math.abs(b.startsAt.getTime() - Date.now()) < 18 * 3_600_000 && ["confirmed", "checked_in"].includes(b.status);
  const canCancel = ["pending_payment", "pending_consent", "confirmed"].includes(b.status);

  return (
    <div className="container section narrow stack" style={{ gap: 24 }}>
      <Link href="/account">← My days</Link>
      <h1>{l?.title ?? "Your shadow day"}</h1>
      <p className="muted">{FORMAT_LABEL[b.format ?? "physical"]} · {l ? `${l.area}, ${l.city} · ` : ""}{formatDay(b.startsAt)}</p>
      <section className="card stack" aria-labelledby="ticket">
        <h2 id="ticket" style={{ fontSize: "1.2rem" }}>Ticket {b.reference}</h2>
        <p style={{ margin: 0 }}>Status: <strong>{STATUS_LABEL[b.status]}</strong></p>
        {b.status === "pending_payment" ? <p style={{ margin: 0 }}>If you&apos;ve just paid, this updates within a minute. Refresh the page.</p> : null}
        {b.status === "pending_consent" ? <p style={{ margin: 0 }}>We&apos;ve texted your parent or guardian. Your day is confirmed once they approve.</p> : null}
        {code ? (
          <div>
            <p style={{ margin: "8px 0 4px" }}>Your check-in code. Show it to your Lead when you arrive. Don&apos;t share it before then.</p>
            <p aria-label={`Check-in code ${code.split("").join(" ")}`} style={{ fontFamily: "var(--font-display)", fontSize: "2.5rem", letterSpacing: "0.3em", margin: 0 }}>{code}</p>
          </div>
        ) : null}
        <p style={{ margin: 0 }}>Paid: {formatMoney(b.priceMinor, b.currency)} (no booking fee).{(b.format ?? "physical") === "physical" ? " Day insurance included." : ""} Free cancellation up to {changeWindowHours(b.format ?? "physical")} hours before.</p>
      </section>

      {isDayOf ? (
        <section className="card stack" aria-labelledby="safety" style={{ borderColor: "var(--danger)" }}>
          <h2 id="safety" style={{ fontSize: "1.2rem" }}>Safety</h2>
          <p style={{ margin: 0 }}>In an emergency, call <a href="tel:112">112</a> first. Our safety team: <a href={`tel:${BUSINESS.safetyPhone}`}>{BUSINESS.safetyPhone}</a>.</p>
          <SosButton bookingId={b._id} />
        </section>
      ) : null}

      <section aria-labelledby="messages-h" id="messages">
        <h2 id="messages-h">Messages with your Lead</h2>
        <MessageThread bookingId={b._id} />
      </section>

      {["checked_in", "completed"].includes(b.status) ? (
        <section aria-labelledby="review-h">
          <h2 id="review-h">Your review</h2>
          <ReviewPanel bookingId={b._id} />
        </section>
      ) : null}

      <DisputePanel bookingId={b._id} />

      {canCancel ? (
        <section aria-labelledby="cancel">
          <h2 id="cancel">Cancel</h2>
          <p>72 hours or more before the start: full refund. Less than 72 hours: full credit for another day. <Link href="/legal/refunds">Refund policy</Link>.</p>
          <CancelBooking bookingId={b._id} currency={b.currency} />
        </section>
      ) : null}
    </div>
  );
}
