import Link from "next/link";
import { BUSINESS } from "@/lib/business";
import CookieSettingsButton from "./CookieSettingsButton";

// Business details and legal links on every page.
export default function SiteFooter() {
  const year = new Date().getFullYear();
  return (
    <footer className="site-footer">
      <div className="container grid">
        <div className="stack">
          <p className="brand" style={{ color: "var(--white)" }}>Shadowday</p>
          <p className="muted">Book a real day inside someone else&apos;s career.</p>
        </div>
        <nav aria-label="Explore">
          <h2 style={{ fontSize: "1rem" }}>Explore</h2>
          <ul>
            <li><Link href="/careers">Find a career</Link></li>
            <li><Link href="/for-schools">For schools</Link></li>
            <li><Link href="/for-employers">For employers</Link></li>
            <li><Link href="/become-a-lead">Become a Lead</Link></li>
            <li><Link href="/safety">Safety</Link></li>
          </ul>
        </nav>
        <nav aria-label="Legal">
          <h2 style={{ fontSize: "1rem" }}>Legal</h2>
          <ul>
            <li><Link href="/legal/privacy">Privacy Policy</Link></li>
            <li><Link href="/legal/terms">Terms of Service</Link></li>
            <li><Link href="/legal/refunds">Refund Policy</Link></li>
            <li><Link href="/legal/cookies">Cookie Policy</Link></li>
            <li><Link href="/legal/parental-consent">Parental consent</Link></li>
            <li><Link href="/legal/data-deletion">Delete my data</Link></li>
            <li><Link href="/legal/licenses">Licences</Link></li>
            <li><CookieSettingsButton /></li>
          </ul>
        </nav>
        <div className="stack">
          <h2 style={{ fontSize: "1rem" }}>Company</h2>
          <address style={{ fontStyle: "normal" }} className="muted">
            {BUSINESS.legalName}<br />
            RC {BUSINESS.cacNumber}<br />
            {BUSINESS.registeredAddress}<br />
            <a href={`mailto:${BUSINESS.supportEmail}`}>{BUSINESS.supportEmail}</a>
          </address>
          <Link href="/about">About us</Link>
          <Link href="/contact">Contact</Link>
        </div>
      </div>
      <div className="container"><p className="muted" style={{ marginTop: 32 }}>© {year} {BUSINESS.legalName}. All rights reserved.</p></div>
    </footer>
  );
}
