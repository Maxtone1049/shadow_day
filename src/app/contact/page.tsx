import Link from "next/link";
import { pageMeta } from "@/lib/seo";
import { BUSINESS } from "@/lib/business";
import SupportForm from "./SupportForm";

export const metadata = pageMeta({
  title: "Contact Shadowday",
  description: "Get help with a booking, hosting, schools or your personal data. Email, phone and our 24/7 safety line.",
  path: "/contact",
});

export default function Contact() {
  return (
    <div className="container section stack narrow">
      <h1>Contact us</h1>
      <div className="grid">
        <section className="card stack"><h2 style={{ fontSize: "1.2rem" }}>Help and bookings</h2><p><a href={`mailto:${BUSINESS.supportEmail}`}>{BUSINESS.supportEmail}</a><br />{BUSINESS.phone}</p></section>
        <section className="card stack"><h2 style={{ fontSize: "1.2rem" }}>Safety, 24/7</h2><p>{BUSINESS.safetyPhone}<br />In an emergency, call 112 first.</p></section>
        <section className="card stack"><h2 style={{ fontSize: "1.2rem" }}>Your personal data</h2><p><a href={`mailto:${BUSINESS.dpoEmail}`}>{BUSINESS.dpoEmail}</a><br /><Link href="/legal/data-deletion">Request data deletion</Link></p></section>
      </div>
      <section aria-labelledby="form-h" className="stack">
        <h2 id="form-h">Send us a message</h2>
        <SupportForm />
      </section>
      <address style={{ fontStyle: "normal" }}>{BUSINESS.legalName}, {BUSINESS.registeredAddress}</address>
    </div>
  );
}
