import Link from "next/link";
import LegalPage from "@/components/LegalPage";
import { pageMeta } from "@/lib/seo";
import { BUSINESS } from "@/lib/business";

export const metadata = pageMeta({
  title: "Parental consent for under 18s",
  description: "How parents and guardians approve, review and withdraw consent for guests aged 15 to 17 on Shadowday.",
  path: "/legal/parental-consent",
});

export default function ParentalConsent() {
  return (
    <LegalPage title="Parental consent for under 18s">
      <h2>When we ask for consent</h2>
      <ol>
        <li><strong>The account:</strong> when a 15 to 17 year old signs up, we text the parent or guardian they named. Until the guardian approves, the young person can browse but can&apos;t book, and we use no data beyond what&apos;s needed to ask for consent.</li>
        <li><strong>Each shadow day:</strong> the guardian approves every booking and decides whether photos or videos are allowed (the default is no).</li>
        <li><strong>School group days:</strong> each student&apos;s guardian approves, even when the school books.</li>
      </ol>
      <h2>How we check it&apos;s really the guardian</h2>
      <p>The guardian opens a link from a text message and confirms with a one-time code sent to the same phone. We record the time, the guardian&apos;s name and relationship, and the version of the text they agreed to.</p>
      <h2>What we never do with children&apos;s data</h2>
      <ul>
        <li>Send marketing or sell or share data for advertising.</li>
        <li>Show a child&apos;s contact details to a Lead.</li>
        <li>Allow filming without the guardian&apos;s yes.</li>
      </ul>
      <h2>Guardians&apos; rights</h2>
      <p>
        You can see, download or delete your child&apos;s data, or withdraw consent, at any time: email{" "}
        <a href={`mailto:${BUSINESS.dpoEmail}`}>{BUSINESS.dpoEmail}</a> or use the <Link href="/legal/data-deletion">deletion request form</Link>.
        Withdrawing consent cancels upcoming days with a full refund.
      </p>
    </LegalPage>
  );
}
