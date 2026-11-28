import Link from "next/link";
import { pageMeta } from "@/lib/seo";
import { BUSINESS } from "@/lib/business";

export const metadata = pageMeta({
  title: "Safety: how Shadowday protects guests and Leads",
  description: "How we check Leads, protect under 18s, handle SOS alerts and keep your personal data safe on every shadow day.",
  path: "/safety",
});

export default function Safety() {
  return (
    <div className="container section stack narrow">
      <h1>How we keep shadow days safe</h1>
      <section aria-labelledby="checks"><h2 id="checks">Before anyone hosts</h2>
        <ul>
          <li>Every Lead&apos;s identity, work and workplace are checked by a person on our team.</li>
          <li>Leads who host under 18s complete extra checks and our safeguarding guidance.</li>
        </ul>
      </section>
      <section aria-labelledby="teens"><h2 id="teens">Under 18s</h2>
        <ul>
          <li>Guests aged 15 to 17 need a parent or guardian to approve their account and every booking by text.</li>
          <li>Filming is off unless the guardian says yes. School groups always travel with a teacher.</li>
          <li>We never send marketing to under 18s.</li>
        </ul>
      </section>
      <section aria-labelledby="day"><h2 id="day">On the day</h2>
        <ul>
          <li>Guests check in with a private code, which starts the day insurance.</li>
          <li>An SOS button reaches our safety team, shares your location for that case only and, for under 18s, alerts the guardian.</li>
          <li>In an emergency, call 112 first. Our safety line is {BUSINESS.safetyPhone}.</li>
        </ul>
      </section>
      <p>Read more in our <Link href="/legal/privacy">Privacy Policy</Link> and <Link href="/legal/parental-consent">parental consent</Link> page.</p>
    </div>
  );
}
