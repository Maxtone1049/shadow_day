import Link from "next/link";
import { BUSINESS } from "@/lib/business";

export default function LegalPage({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <article className="container section narrow legal">
      <h1>{title}</h1>
      <p className="muted">Last updated: {BUSINESS.legalLastUpdated} · {BUSINESS.legalName} (RC {BUSINESS.cacNumber})</p>
      <p className="alert" style={{ background: "#fff7ed", color: "#7c2d12" }}>
        Draft for legal review. Items in [square brackets] must be completed before launch.
      </p>
      {children}
      <hr style={{ margin: "40px 0", border: "none", borderTop: "1px solid var(--line)" }} />
      <p className="muted">
        Questions? Email <a href={`mailto:${BUSINESS.privacyEmail}`}>{BUSINESS.privacyEmail}</a>. Related:{" "}
        <Link href="/legal/privacy">Privacy</Link> · <Link href="/legal/terms">Terms</Link> · <Link href="/legal/refunds">Refunds</Link> ·{" "}
        <Link href="/legal/cookies">Cookies</Link>
      </p>
    </article>
  );
}
