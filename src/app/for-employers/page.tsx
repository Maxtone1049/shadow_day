import Link from "next/link";
import { pageMeta } from "@/lib/seo";

export const metadata = pageMeta({
  title: "Shadowday for employers: onboarding and internal shadow days",
  description: "Use shadow days for onboarding, internal moves between teams and hosting school groups. One contract, approvals built in.",
  path: "/for-employers",
});

export default function ForEmployers() {
  return (
    <div className="container section stack narrow">
      <h1>Shadow days for your teams</h1>
      <p className="muted" style={{ fontSize: "1.15rem" }}>Help people find the right role before they move into it.</p>
      <div className="grid">
        <section className="card stack"><h2 style={{ fontSize: "1.2rem" }}>Onboarding days</h2><p>New hires spend a day beside an experienced colleague before formal training starts.</p></section>
        <section className="card stack"><h2 style={{ fontSize: "1.2rem" }}>Try before you move</h2><p>Staff test another team&apos;s work, with approval from both managers, before applying for an internal role.</p></section>
        <section className="card stack"><h2 style={{ fontSize: "1.2rem" }}>Host students</h2><p>Your staff become Leads for school groups, an early look at future talent.</p></section>
      </div>
      <div className="row">
        <Link href="/org/new" className="btn btn-primary">Set up your company</Link>
        <Link href="/contact" className="btn btn-secondary">Ask about pricing</Link>
      </div>
    </div>
  );
}
