import Link from "next/link";
import type { Metadata } from "next";
import { requirePage } from "@/lib/server/current";
import { bookingsRepo } from "@/lib/server/repo";
import { listingTitles, STATUS_LABEL, formatDay } from "@/lib/server/views";
import { formatMoney } from "@/lib/core/money";
import EmailPrefs from "./EmailPrefs";
import DeleteAccount from "./DeleteAccount";
import SignOut from "./SignOut";
import SupportReply from "./SupportReply";
import { C } from "@/lib/server/db";
import { verificationLevelOf, guardianLevelOf, levelLabel, canRaiseLevel } from "@/lib/core/eligibility";

export const metadata: Metadata = { title: "Your account", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function AccountPage() {
  const { actor, user } = await requirePage({ next: "/account" });
  const bookings = await bookingsRepo.list(actor, { $or: [{ guestUserId: actor.id }, { guardianUserId: actor.id }] }, 50);
  const titles = await listingTitles(bookings);
  const isMinor = user.ageBand === "15-17";
  const level = { ageBand: user.ageBand, verificationLevel: verificationLevelOf(user), guardianLevel: guardianLevelOf(user) };
  const tickets = await (await C.support()).find({ userId: actor.id }).sort({ updatedAt: -1 }).limit(10).toArray();
  return (
    <div className="container section narrow stack" style={{ gap: 32 }}>
      <div className="row" style={{ justifyContent: "space-between" }}>
        <h1>Hi {user.firstName}</h1>
        <SignOut />
      </div>
      {isMinor && !user.guardianVerifiedAt ? (
        <p className="alert" style={{ background: "#fff7ed", color: "#7c2d12" }}>We&apos;re waiting for your parent or guardian to approve your account by text. You can browse careers meanwhile.</p>
      ) : null}
      <div className="row">
        {actor.roles.includes("lead") ? <Link href="/lead" className="btn btn-secondary">Lead hosting</Link> : null}
        {actor.orgId ? <Link href="/org" className="btn btn-secondary">Organisation dashboard</Link> : null}
        {!actor.roles.includes("lead") && !isMinor ? <Link href="/lead/apply" className="btn btn-secondary">Host as a Lead</Link> : null}
        {!actor.orgId && !isMinor ? <Link href="/org/new" className="btn btn-secondary">Set up a school or company</Link> : null}
      </div>

      <section aria-labelledby="verify-h" className="card stack" style={{ gap: 8 }}>
        <h2 id="verify-h" style={{ fontSize: "1.2rem" }}>Verification</h2>
        <p style={{ margin: 0 }}><strong>Your level:</strong> {levelLabel(level)}</p>
        <p className="muted" style={{ margin: 0 }}>
          {isMinor
            ? level.guardianLevel === "verified" || level.guardianLevel === "school_verified"
              ? "You can book virtual days, and in-person days with teen-approved Leads."
              : level.guardianLevel === "sms_only" ? "You can book virtual days. In-person days need your parent or guardian to complete an ID check." : "Once your parent or guardian approves your account, you can book virtual days."
            : level.verificationLevel === "id_verified" ? "You can book virtual and in-person days." : "You can book virtual days. In-person days need a quick ID check."}
        </p>
        {canRaiseLevel(level) ? <Link href="/account/verify" className="btn btn-secondary" style={{ alignSelf: "flex-start" }}>Verify</Link> : null}
      </section>

      {user.creditMinor && user.creditMinor > 0 ? (
        <p className="alert alert-success">You have {formatMoney(user.creditMinor, "NGN")} credit from a late cancellation, valid for 12 months. Contact us to use it on your next day.</p>
      ) : null}

      <section aria-labelledby="days">
        <h2 id="days">My days</h2>
        {bookings.length === 0 ? (
          <p>No bookings yet. <Link href="/careers">Find a career to try</Link>.</p>
        ) : (
          <ul className="stack" style={{ listStyle: "none", padding: 0 }}>
            {bookings.map((b) => (
              <li key={b._id} className="card row" style={{ justifyContent: "space-between" }}>
                <div className="stack" style={{ gap: 2 }}>
                  <strong>{titles.get(b.listingId)?.title ?? "Shadow day"}</strong>
                  <span className="muted">{formatDay(b.startsAt)} · {STATUS_LABEL[b.status]} · {formatMoney(b.priceMinor, b.currency)}</span>
                </div>
                <Link href={`/account/bookings/${b._id}`}>View<span className="sr-only"> booking {b.reference}</span></Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="help-h" id="help">
        <h2 id="help-h">Help requests</h2>
        {tickets.length === 0 ? <p>None. Need help? <Link href="/contact">Contact us</Link>.</p> : tickets.map((t) => (
          <details key={t._id} className="card" style={{ marginBottom: 10 }}>
            <summary style={{ fontWeight: 600, cursor: "pointer", minHeight: 32 }}>{t.reference} · {t.status === "closed" ? "Closed" : t.status === "waiting" ? "We replied" : "Open"}</summary>
            <ol style={{ listStyle: "none", padding: 0 }}>
              {t.messages.map((m, i) => <li key={i} style={{ margin: "8px 0" }}><strong>{m.from === "staff" ? "Shadowday" : "You"}:</strong> <span style={{ whiteSpace: "pre-wrap" }}>{m.body}</span></li>)}
            </ol>
            {t.status !== "closed" ? <SupportReply ticketId={t._id} /> : null}
          </details>
        ))}
      </section>

      <section aria-labelledby="emails-h" id="emails">
        <h2 id="emails-h">Email preferences</h2>
        {isMinor ? (
          <p>We only send you emails about your account and bookings. We don&apos;t send marketing to under 18s.</p>
        ) : (
          <EmailPrefs initial={user.marketingOptIn} />
        )}
      </section>

      <section aria-labelledby="data">
        <h2 id="data">Your data</h2>
        <p>Download a copy of everything we hold about you, as a file you can open in any text editor.</p>
        <a className="btn btn-secondary" href="/api/v1/me/export" download style={{ alignSelf: "flex-start" }}>Download my data</a>
      </section>

      <section aria-labelledby="delete-h" id="delete">
        <h2 id="delete-h">Delete my account</h2>
        <p>This closes your account, signs you out everywhere and erases your personal data within 30 days. Upcoming bookings are cancelled and refunded in full.</p>
        <DeleteAccount />
      </section>
      <p className="muted"><Link href="/legal/privacy">Privacy Policy</Link> · <Link href="/legal/terms">Terms</Link> · <Link href="/legal/refunds">Refunds</Link></p>
    </div>
  );
}
