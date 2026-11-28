import Link from "next/link";
import LegalPage from "@/components/LegalPage";
import { pageMeta } from "@/lib/seo";
import { BUSINESS } from "@/lib/business";

export const metadata = pageMeta({
  title: "Licences for fonts, images and software",
  description: "The licences for the fonts, images and open-source software used on Shadowday, and the rights in content made on the platform.",
  path: "/legal/licenses",
});

export default function Licenses() {
  return (
    <LegalPage title="Licences for fonts, images and software">
      <h2>Fonts</h2>
      <div className="table-wrap"><table>
        <thead><tr><th scope="col">Font</th><th scope="col">Licence</th><th scope="col">How we use it</th></tr></thead>
        <tbody>
          <tr><td>Inter (Rasmus Andersson)</td><td><a href="https://openfontlicense.org" rel="noopener">SIL Open Font License 1.1</a></td><td>Body text; served from our own servers</td></tr>
          <tr><td>Space Grotesk (Florian Karsten)</td><td><a href="https://openfontlicense.org" rel="noopener">SIL Open Font License 1.1</a></td><td>Headings; served from our own servers</td></tr>
        </tbody>
      </table></div>
      <p>Both fonts are free to use commercially, including in apps. We serve them ourselves, so visiting our site doesn&apos;t send your data to a font provider.</p>

      <h2>Images and graphics</h2>
      <ul>
        <li><strong>Logo, icons and share image:</strong> created by {BUSINESS.legalName}. All rights reserved. The Shadowday name and logo are our trade marks [TRADE MARK APPLICATION NUMBER, IF FILED].</li>
        <li><strong>Lead photos and listing text:</strong> owned by the Lead who uploaded them. Leads give us a non-exclusive licence to display them on Shadowday while the listing is active (see the <Link href="/legal/terms">Terms</Link>). We don&apos;t use stock photos of people presented as real Leads or guests.</li>
        <li><strong>Day reflections and certificates generated on Shadowday:</strong> the guest owns their reflection. Generated certificates use our licensed fonts and our own artwork, and may be shared freely for personal use.</li>
        <li><strong>Any AI-generated or stock images</strong> used in marketing are labelled and their licence is recorded here: [LIST SOURCE + LICENCE FOR EACH, OR &quot;NONE&quot;].</li>
      </ul>

      <h2>Open-source software</h2>
      <p>Shadowday is built with open-source software including Next.js and React (MIT), the MongoDB Node.js driver (Apache 2.0), Zod (MIT) and Flutter (BSD 3-Clause). A full list with licence texts ships with each release of our apps (in the app: Account › Legal › Open-source licences).</p>
    </LegalPage>
  );
}
