import Link from "next/link";
import type { Metadata } from "next";
import { requirePage } from "@/lib/server/current";
import { bookingsRepo } from "@/lib/server/repo";
import { listingTitles, STATUS_LABEL, formatDay } from "@/lib/server/views";
import { formatMoney } from "@/lib/core/money";
import CheckIn from "./CheckIn";
import LeadNav from "./LeadNav";

export const metadata: Metadata = { title: "Lead hosting", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function LeadPage() {
  const { actor, user } = await requirePage({ lead: true, next: "/lead" });
  const since = new Date(Date.now() - 12 * 3_600_000);
  const bookings = await bookingsRepo.list(actor, { leadUserId: actor.id, startsAt: { $gte: since } }, 50);
  const titles = await listingTitles(bookings);
  const upcoming = [...bookings].sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime());
  return (
    <div className="container section narrow stack" style={{ gap: 28 }}>
      <LeadNav current="/lead" />
      <h1>Hosting, {user.firstName}</h1>
      <p className="muted">Guests show you a 4-digit code when they arrive. Check-in opens 2 hours before the start and starts the day insurance.</p>
      <section aria-labelledby="up">
        <h2 id="up">Upcoming days</h2>
        {upcoming.length === 0 ? <p>No upcoming days.</p> : (
          <ul className="stack" style={{ listStyle: "none", padding: 0 }}>
            {upcoming.map((b) => (
              <li key={b._id} className="card stack">
                <strong>{titles.get(b.listingId)?.title ?? "Shadow day"} · {b.groupSize > 1 ? `group of ${b.groupSize}` : "1 guest"}</strong>
                <span className="muted">{formatDay(b.startsAt)} · {STATUS_LABEL[b.status]} · you receive {formatMoney(b.leadReceivesMinor, b.currency)}</span>
                {b.status === "confirmed" ? <CheckIn bookingId={b._id} reference={b.reference} /> : null}
                <Link href={`/lead/bookings/${b._id}`}>Messages and details<span className="sr-only"> for {b.reference}</span></Link>
              </li>
            ))}
          </ul>
        )}
      </section>
      <p>Need help on the day? See <Link href="/safety">safety</Link> or <Link href="/contact">contact us</Link>.</p>
    </div>
  );
}
