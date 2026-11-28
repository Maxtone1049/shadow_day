import Link from "next/link";
import LegalPage from "@/components/LegalPage";
import { pageMeta } from "@/lib/seo";
import { BUSINESS } from "@/lib/business";
import { COMMISSION_RATE } from "@/lib/core/money";

export const metadata = pageMeta({
  title: "Terms of Service",
  description: "The rules for using Shadowday as a guest, a Lead, a school or an employer.",
  path: "/legal/terms",
});

export default function Terms() {
  const keep = Math.round((1 - COMMISSION_RATE) * 100);
  return (
    <LegalPage title="Terms of Service">
      <h2>1. About these terms</h2>
      <p>These terms are an agreement between you and {BUSINESS.legalName}. By creating an account you agree to them and to our <Link href="/legal/privacy">Privacy Policy</Link>.</p>

      <h2>2. Who can use Shadowday</h2>
      <ul>
        <li>You must be at least 15. If you are under 18, a parent or guardian must approve your account and each booking.</li>
        <li>Leads must be at least 18, legally allowed to do their work, and allowed by their employer or workplace to host guests.</li>
        <li>You must give accurate information and keep your password private.</li>
      </ul>

      <h2>3. Booking and prices</h2>
      <ul>
        <li>The price on a Lead&apos;s page is the full price you pay. We add no booking, service or card fees at checkout.</li>
        <li>Shadowday keeps a {100 - keep}% commission from the Lead&apos;s share; the Lead receives {keep}%.</li>
        <li>A booking is confirmed when payment succeeds and, for under 18s, when the guardian approves. Cancellations and refunds follow our <Link href="/legal/refunds">Refund Policy</Link>.</li>
      </ul>

      <h2>4. Shadow rules (guests)</h2>
      <ul>
        <li>You are there to observe. Only try tasks your Lead offers and follow their safety instructions.</li>
        <li>Don&apos;t film, record or post anything without the Lead&apos;s permission in the app; never film other customers, patients or confidential material.</li>
        <li>Respect confidentiality: what you see at a workplace stays private.</li>
      </ul>

      <h2>5. Lead responsibilities</h2>
      <ul>
        <li>Describe your day honestly, keep your workplace safe and follow our safeguarding rules for under 18s.</li>
        <li>Never ask a guest for money, contact details or to meet outside Shadowday.</li>
        <li>By uploading photos or text, you confirm you have the right to them and give Shadowday a non-exclusive licence to show them on Shadowday and in its marketing while your listing is active.</li>
      </ul>

      <h2>6. Reviews</h2>
      <p>
        Only people who completed a shadow day can rate it. We never write, buy or edit reviews, and we don&apos;t let Leads pay for or remove honest
        ones. We may remove reviews that break the law or our rules (for example, abuse or personal details) and we show the total number of reviews.
      </p>

      <h2>7. Safety and insurance</h2>
      <p>Day insurance covers each confirmed shadow day from check-in, under the terms of our policy with [INSURANCE PARTNER]. In an emergency, call 112 first, then use SOS in the app.</p>

      <h2>8. Suspension</h2>
      <p>We may suspend accounts that break these terms or put people at risk. We will explain why unless doing so would put someone in danger or break the law.</p>

      <h2>9. Our responsibility to you</h2>
      <p>
        We do our best to check Leads and keep Shadowday running, but Leads are independent professionals, not our employees. Nothing in these terms
        limits rights you have under consumer protection law, including the Federal Competition and Consumer Protection Act 2018, or our liability
        for death or personal injury caused by our negligence. [LIMITATION OF LIABILITY CLAUSE FOR LEGAL REVIEW.]
      </p>

      <h2>10. Law and disputes</h2>
      <p>These terms are governed by the laws of the Federal Republic of Nigeria. Please contact us first at <a href={`mailto:${BUSINESS.supportEmail}`}>{BUSINESS.supportEmail}</a>; we aim to resolve complaints within 14 days. [DISPUTE RESOLUTION AND UK/US CONSUMER TERMS FOR LEGAL REVIEW.]</p>
    </LegalPage>
  );
}
