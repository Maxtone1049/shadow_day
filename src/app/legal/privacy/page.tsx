import Link from "next/link";
import LegalPage from "@/components/LegalPage";
import { pageMeta } from "@/lib/seo";
import { BUSINESS } from "@/lib/business";

export const metadata = pageMeta({
  title: "Privacy Policy",
  description: "What personal data Shadowday collects, why, who we share it with, how long we keep it and how to use your rights.",
  path: "/legal/privacy",
});

export default function Privacy() {
  return (
    <LegalPage title="Privacy Policy">
      <h2>1. Who we are</h2>
      <p>
        {BUSINESS.legalName} (&quot;Shadowday&quot;, &quot;we&quot;) runs shadowday websites and apps and is the data controller for the personal data
        described here. Registered address: {BUSINESS.registeredAddress}. Our Data Protection Officer is {BUSINESS.dpoName},
        reachable at <a href={`mailto:${BUSINESS.dpoEmail}`}>{BUSINESS.dpoEmail}</a>. We follow the Nigeria Data Protection Act 2023
        and, for people in the United Kingdom, the UK GDPR and Data Protection Act 2018.
      </p>

      <h2>2. What we collect, and what we don&apos;t</h2>
      <p>We only collect what each feature needs.</p>
      <ul>
        <li><strong>Guests:</strong> first name, email address, password (stored only as a one-way hash), age group (15–17 or 18+), bookings, messages with your Lead, ratings you give and the career-fit result you choose.</li>
        <li><strong>Guests aged 15–17:</strong> also a parent or guardian&apos;s phone number, and their consent records (time, method and the version of the consent text).</li>
        <li><strong>Leads:</strong> also phone number, workplace, an identity document and proof of work for verification, and bank account details for payouts.</li>
        <li><strong>Schools and employers:</strong> staff names and work emails; for students, first name, class and guardian phone number provided by the school.</li>
        <li>
          <strong>ID checks (only for in-person days, only if you choose to do one):</strong> adult guests, and the parent or guardian of a
          guest aged 15–17, can verify their identity with our licensed verification provider, [IDENTITY PROVIDER], which uses the National
          Identity Management Commission&apos;s consent-based NINAuth service. You enter your name, NIN and (adults) phone number and take a
          short selfie check on the provider&apos;s page. <strong>We keep only the result</strong> (for example &quot;name matches&quot;, &quot;selfie
          check passed&quot;), the provider&apos;s reference, and a one-way keyed fingerprint of the NIN and phone number so we can spot one
          person acting as guardian for many unrelated children. We do not store your NIN, phone number from the check, or selfie images;
          selfies are kept by the provider under its own retention rules and our contract with it.
        </li>
        <li><strong>Safety:</strong> your location only when you press SOS, and only for that safety case.</li>
        <li><strong>Technical:</strong> IP address and device type, used for security (for example to stop password-guessing) and kept in logs for up to 30 days.</li>
      </ul>
      <p>
        We do <strong>not</strong> collect guests&apos; date of birth, gender, home address or BVN numbers, or advertising
        identifiers, and we never store national ID (NIN) numbers. We don&apos;t sell personal data or use it for third-party advertising. Card details are entered on our payment
        provider&apos;s page and never reach our servers.
      </p>

      <h2>3. Why we use it (and our legal basis)</h2>
      <div className="table-wrap"><table>
        <thead><tr><th scope="col">Purpose</th><th scope="col">Legal basis</th></tr></thead>
        <tbody>
          <tr><td>Creating your account, bookings, payments, tickets and payouts</td><td>Performance of a contract</td></tr>
          <tr><td>Verifying Leads and protecting guests, including SOS and incident handling</td><td>Legitimate interests; vital interests in emergencies</td></tr>
          <tr><td>Accounts and bookings for under 18s</td><td>Consent of a parent or guardian</td></tr>
          <tr><td>ID checks for in-person days (guests and guardians)</td><td>Your consent, given by ticking a box before the check; legitimate interests in protecting children</td></tr>
          <tr><td>Keeping payment and tax records</td><td>Legal obligation</td></tr>
          <tr><td>Security, fraud prevention and keeping the service working</td><td>Legitimate interests</td></tr>
          <tr><td>Marketing emails (adults who opt in only)</td><td>Consent, which you can withdraw at any time</td></tr>
          <tr><td>Optional analytics cookies</td><td>Consent</td></tr>
        </tbody>
      </table></div>

      <h2>4. Children</h2>
      <p>
        Shadowday is for people aged 15 and over. Under Nigerian law anyone under 18 is a child, so a parent or guardian must approve the
        account and each booking by confirming a code sent to their phone. For in-person days, the parent or guardian also completes their own
        ID check (or the child&apos;s school confirms them from its records), and Shadowday staff have a short video call with them before the
        child&apos;s first in-person day. A parent or guardian pays for in-person days. We never send marketing to under 18s and filming is off unless the
        guardian agrees. Guardians can withdraw consent or ask us to delete their child&apos;s data at any time. See our{" "}
        <Link href="/legal/parental-consent">parental consent page</Link>.
      </p>

      <h2>5. Who we share data with</h2>
      <p>Only with service providers that help us run Shadowday, under written contracts, and only what they need:</p>
      <ul>
        <li>Paystack (payments and payouts)</li>
        <li>[IDENTITY PROVIDER] (ID checks with NIN and selfie, only for people who choose to do one)</li>
        <li>Resend (sending emails) and Termii (sending text messages)</li>
        <li>[HOSTING PROVIDER] and MongoDB Atlas (hosting and database, region: [REGION])</li>
        <li>[INSURANCE PARTNER] (only when a claim is made)</li>
      </ul>
      <p>
        Your Lead sees your first name, age group and the reason you gave for booking, never your email or phone number. We may share data with
        police or emergency services when someone&apos;s safety is at risk, or when the law requires it.
      </p>

      <h2>6. International transfers</h2>
      <p>
        Some providers process data outside Nigeria [LIST COUNTRIES]. When they do, we rely on safeguards permitted by the Nigeria Data Protection
        Act 2023 and UK law, such as contractual clauses.
      </p>

      <h2>7. How long we keep data</h2>
      <div className="table-wrap"><table>
        <thead><tr><th scope="col">Data</th><th scope="col">How long</th></tr></thead>
        <tbody>
          <tr><td>Account data</td><td>Until you delete your account, then erased within 30 days</td></tr>
          <tr><td>Lead identity documents</td><td>Deleted 90 days after the verification decision; only the result is kept</td></tr>
          <tr><td>Payment and booking records</td><td>[6] years for tax law, with your name removed after account deletion</td></tr>
          <tr><td>Messages</td><td>12 months after the shadow day</td></tr>
          <tr><td>Safety cases and consent records</td><td>[6] years, to protect children and respond to claims</td></tr>
          <tr><td>ID-check results (not the NIN or selfie, which we never keep)</td><td>6 years, as child-safety records</td></tr>
          <tr><td>Security logs</td><td>30 days</td></tr>
          <tr><td>Cookie consent records</td><td>2 years</td></tr>
        </tbody>
      </table></div>

      <h2>8. How we protect it</h2>
      <p>
        Encryption in transit (HTTPS) and at rest, extra encryption for phone numbers, hashed passwords and session tokens, two-step verification
        for our staff, role-based access with every access to a child&apos;s record logged, and regular security reviews. No system is perfectly
        secure; if a breach affects you, we will tell you and the regulator as the law requires.
      </p>

      <h2>9. Your rights</h2>
      <p>
        You can ask to access, correct, delete or download your data, to restrict or object to how we use it, and to withdraw consent. You can download
        your data and delete your account in your account settings, or use our <Link href="/legal/data-deletion">data deletion request form</Link>.
        We reply within 30 days. You can also complain to the Nigeria Data Protection Commission, or in the UK to the Information Commissioner&apos;s Office.
      </p>

      <h2>10. Cookies and emails</h2>
      <p>
        See our <Link href="/legal/cookies">Cookie Policy</Link>. Every marketing email has a one-click unsubscribe link, and you can change email
        preferences in your account.
      </p>

      <h2>11. Changes</h2>
      <p>If we make important changes, we will tell you by email or in the app before they take effect.</p>
    </LegalPage>
  );
}
