import LegalPage from "@/components/LegalPage";
import CookieSettingsButton from "@/components/CookieSettingsButton";
import { pageMeta } from "@/lib/seo";

export const metadata = pageMeta({
  title: "Cookie Policy",
  description: "The cookies Shadowday uses, why, how long they last and how to change your choice.",
  path: "/legal/cookies",
});

export default function Cookies() {
  return (
    <LegalPage title="Cookie Policy">
      <p>Cookies are small files a website stores on your device. Shadowday uses as few as possible.</p>
      <h2>Essential cookies (always on)</h2>
      <p>These are needed for the site to work and keep your account secure, so they don&apos;t need consent.</p>
      <div className="table-wrap"><table>
        <thead><tr><th scope="col">Name</th><th scope="col">Purpose</th><th scope="col">Lasts</th></tr></thead>
        <tbody>
          <tr><td><code>__Host-sd_session</code></td><td>Keeps you signed in. Secure, cannot be read by scripts.</td><td>Up to 30 days (8 hours for staff)</td></tr>
          <tr><td><code>sd_consent</code></td><td>Remembers your cookie choice.</td><td>180 days</td></tr>
        </tbody>
      </table></div>
      <h2>Optional analytics cookies (off unless you agree)</h2>
      <p>We don&apos;t currently use any. If we add privacy-friendly analytics, we will list them here and they will only run after you choose &quot;Accept analytics&quot;.</p>
      <h2>Advertising cookies</h2>
      <p>We don&apos;t use advertising or cross-site tracking cookies.</p>
      <h2>Change your choice</h2>
      <p><CookieSettingsButton /> at any time, or delete cookies in your browser settings.</p>
    </LegalPage>
  );
}
