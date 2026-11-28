import Link from "next/link";
import { pageMeta } from "@/lib/seo";

export const metadata = pageMeta({
  title: "Shadowday for schools: career days with real professionals",
  description: "Book group shadow days for your senior students with verified professionals. Guardian consent by SMS, a teacher on every day, and reports for parents.",
  path: "/for-schools",
});

export default function ForSchools() {
  return (
    <div className="container section stack narrow">
      <h1>Real workdays for your students</h1>
      <p className="muted" style={{ fontSize: "1.15rem" }}>Group shadow days with verified professionals, booked and tracked from one dashboard.</p>
      <section aria-labelledby="included">
        <h2 id="included">What&apos;s included</h2>
        <ul>
          <li>Leads checked for ID, work and workplace, with extra checks before they host teenagers.</li>
          <li>Guardian consent collected for every student by SMS, with a filming choice that defaults to &quot;no&quot;.</li>
          <li>A teacher goes with every group. Day insurance and a 24/7 safety line on every day.</li>
          <li>Career-fit ratings and Lead notes for each student, and a report you can share with parents.</li>
        </ul>
      </section>
      <section aria-labelledby="start">
        <h2 id="start">Getting started</h2>
        <ol>
          <li>Sign up with your school email. We verify the school before your first booking.</li>
          <li>Invite your teachers and upload your class list.</li>
          <li>Choose a career and a date. We match Leads who host students.</li>
        </ol>
        <div className="row">
          <Link href="/org/new" className="btn btn-primary">Set up your school</Link>
          <Link href="/contact" className="btn btn-secondary">Talk to us</Link>
        </div>
      </section>
      <p>See <Link href="/safety">how we keep students safe</Link> and how we handle <Link href="/legal/parental-consent">parental consent</Link>.</p>
    </div>
  );
}
