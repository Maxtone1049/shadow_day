import Link from "next/link";
import { pageMeta } from "@/lib/seo";
import { COMMISSION_RATE } from "@/lib/core/money";

export const metadata = pageMeta({
  title: "Become a Lead: get paid to show people your work",
  description: "Host shadow days in your workplace. You set the price and dates. Shadowday handles booking, payment, insurance and safety checks.",
  path: "/become-a-lead",
});

export default function BecomeALead() {
  const keep = Math.round((1 - COMMISSION_RATE) * 100);
  return (
    <div className="container section stack narrow">
      <h1>Your Monday is someone&apos;s dream. Get paid to show them.</h1>
      <section aria-labelledby="how">
        <h2 id="how">How hosting works</h2>
        <ol>
          <li>Apply with your career and workplace. We check your ID, your work and your workplace.</li>
          <li>Write your day: a simple timeline and one hands-on task. Set your price and dates.</li>
          <li>Accept requests, check guests in with their code, and rate them at the end.</li>
        </ol>
      </section>
      <section aria-labelledby="money">
        <h2 id="money">What you earn</h2>
        <p>You keep {keep}% of every booking. Shadowday&apos;s {100 - keep}% covers payments, insurance, safety support and finding your guests. Payouts go to your bank account every Friday for days completed that week.</p>
      </section>
      <div className="row"><Link href="/lead/apply" className="btn btn-primary">Apply to host</Link><Link href="/signup?for=lead" className="btn btn-secondary">New here? Create an account first</Link></div>
      <p>Read the <Link href="/legal/terms">Terms of Service</Link> and <Link href="/safety">our safety rules</Link> first.</p>
    </div>
  );
}
