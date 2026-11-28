import Link from "next/link";
import LegalPage from "@/components/LegalPage";
import { pageMeta } from "@/lib/seo";
import { BUSINESS } from "@/lib/business";
import DeletionRequestForm from "./DeletionRequestForm";

export const metadata = pageMeta({
  title: "Request deletion of your data",
  description: "Ask Shadowday to close your account and delete your personal data, even if you can't sign in.",
  path: "/legal/data-deletion",
});

export default function DataDeletion() {
  return (
    <LegalPage title="Request deletion of your data">
      <p>
        Signed in? The quickest way is <Link href="/account#delete">Account › Delete my account</Link>, or in the app: Account › Delete account.
        If you can&apos;t sign in, use this form. We&apos;ll email a confirmation link to the address on the account, so nobody else can delete it.
      </p>
      <DeletionRequestForm />
      <h2>What happens next</h2>
      <ul>
        <li>Your account is closed straight away and you&apos;re signed out on every device.</li>
        <li>Your personal data is erased within 30 days. Upcoming bookings are cancelled with a full refund.</li>
        <li>We keep only what the law requires (payment records for tax, and safety records involving under 18s) with access restricted. See the retention table in our <Link href="/legal/privacy">Privacy Policy</Link>.</li>
      </ul>
      <p>Parents or guardians asking about a child&apos;s data, or anyone who prefers email: <a href={`mailto:${BUSINESS.dpoEmail}`}>{BUSINESS.dpoEmail}</a>.</p>
    </LegalPage>
  );
}
