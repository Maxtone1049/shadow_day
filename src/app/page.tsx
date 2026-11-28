import Link from "next/link";
import { pageMeta } from "@/lib/seo";
import JsonLd from "@/components/JsonLd";
import { faqLd } from "@/lib/core/jsonld";
import { currentDrop } from "@/lib/server/drops";
import ListingCard from "@/components/ListingCard";

export const metadata = pageMeta({
  title: "Shadowday: try a real day in any career",
  description: "Book a paid day alongside a verified professional in Lagos. See the work up close, ask honest questions and try one hands-on task before you choose a career.",
  path: "/",
});

const FAQ = [
  { q: "What is a shadow day?", a: "A day (usually 4 to 8 hours) spent beside a working professional, called a Lead. You watch real work, ask questions and try one task the Lead offers." },
  { q: "Who are the Leads?", a: "Professionals who apply to host. We check their ID, their work and their workplace before they can take bookings. Leads who host teenagers are checked further." },
  { q: "Can under 18s book?", a: "Yes, from age 15, with a parent or guardian's consent. The guardian approves the account and each day by text message." },
  { q: "Are there booking fees?", a: "No. You pay the price shown on the Lead's page and nothing more. Shadowday's commission comes out of the Lead's share." },
  { q: "What if I need to cancel?", a: "Cancel up to 72 hours before an in-person day, or 24 hours before a virtual session, for a full refund. After that you get credit for another day. If the Lead cancels, you always get a full refund." },
];

export const dynamic = "force-dynamic";

export default async function Home() {
  const drop = await currentDrop().catch(() => null);
  return (
    <>
      <section className="section">
        <div className="container stack" style={{ gap: 20 }}>
          <h1>Try life on. Book a real day inside someone else&apos;s career.</h1>
          <p style={{ fontSize: "1.2rem", maxWidth: 680 }} className="muted">
            Spend a day beside a verified professional in Lagos: a producer, a baker, a pilot, a nurse. See what the job is
            really like before you spend years and money on it.
          </p>
          <div className="row">
            <Link href="/careers" className="btn btn-primary">Find a career to try</Link>
            <Link href="/become-a-lead" className="btn btn-secondary">Host as a Lead</Link>
          </div>
        </div>
      </section>

      {drop && drop.listings.length > 0 ? (
        <section className="section" aria-labelledby="drop-h">
          <div className="container stack">
            <h2 id="drop-h">Shadow Drop: {drop.title}</h2>
            <p className="muted">{drop.description} Until {drop.endsAt.toLocaleDateString("en-NG", { dateStyle: "medium", timeZone: "Africa/Lagos" })}.</p>
            <div className="stack">{drop.listings.map((l) => <ListingCard key={l.slug} l={l} />)}</div>
          </div>
        </section>
      ) : null}

      <section className="section dark" aria-labelledby="how">
        <div className="container">
          <h2 id="how">How it works</h2>
          <ol className="grid" style={{ listStyle: "none", padding: 0 }}>
            <li className="stack"><h3>1. Choose a career</h3><p className="muted">Browse by job, area or what you enjoy. Each page shows the day hour by hour and the full price.</p></li>
            <li className="stack"><h3>2. Book and get approved</h3><p className="muted">Pay securely. Under 18s need a parent or guardian to approve by text.</p></li>
            <li className="stack"><h3>3. Shadow for a day</h3><p className="muted">Check in with your code. Day insurance and a 24/7 safety line are included.</p></li>
            <li className="stack"><h3>4. Reflect</h3><p className="muted">Rate how well the career fits you and get a personal note from your Lead.</p></li>
          </ol>
        </div>
      </section>

      <section className="section" aria-labelledby="who">
        <div className="container grid">
          <h2 id="who" className="sr-only">Who Shadowday is for</h2>
          <article className="card stack"><h3>Students and career switchers</h3><p>Test a career before choosing a course, a degree or a big change.</p><Link href="/careers">Browse careers</Link></article>
          <article className="card stack"><h3>Schools</h3><p>Book group days for your students, with guardian consent handled for you.</p><Link href="/for-schools">Shadowday for schools</Link></article>
          <article className="card stack"><h3>Employers</h3><p>Onboarding days, internal moves and hosting students as Leads.</p><Link href="/for-employers">Shadowday for employers</Link></article>
        </div>
      </section>

      <section className="section" aria-labelledby="faq">
        <div className="container narrow">
          <h2 id="faq">Questions</h2>
          {FAQ.map((f) => (
            <details key={f.q} className="card" style={{ marginBottom: 10 }}>
              <summary style={{ fontWeight: 600, cursor: "pointer", minHeight: 32 }}>{f.q}</summary>
              <p style={{ marginTop: 10 }}>{f.a}</p>
            </details>
          ))}
          <p>More on <Link href="/safety">how we keep shadow days safe</Link> and our <Link href="/legal/refunds">refund policy</Link>.</p>
        </div>
      </section>
      <JsonLd data={faqLd(FAQ)} />
    </>
  );
}
