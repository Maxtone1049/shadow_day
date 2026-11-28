import type { Metadata, Viewport } from "next";
import { Inter, Space_Grotesk } from "next/font/google";
import "./globals.css";
import SiteHeader from "@/components/SiteHeader";
import { getSettings } from "@/lib/server/settings";
import SiteFooter from "@/components/SiteFooter";
import CookieBanner from "@/components/CookieBanner";
import JsonLd from "@/components/JsonLd";
import { organizationLd, websiteLd } from "@/lib/core/jsonld";
import { BUSINESS } from "@/lib/business";
import { SITE_URL, SITE_NAME, DEFAULT_OG_IMAGE } from "@/lib/seo";
import { currentSession } from "@/lib/server/current";

// Fonts are downloaded at build time and served from our own domain (no calls
// to Google from visitors' browsers). Both are licensed under the SIL Open
// Font License 1.1 (see /legal/licenses). display: "swap" avoids invisible text.
const inter = Inter({ subsets: ["latin"], display: "swap", variable: "--font-inter" });
const grotesk = Space_Grotesk({ subsets: ["latin"], display: "swap", weight: ["500", "700"], variable: "--font-grotesk" });

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: "Shadowday: try a real day in any career", template: "%s | Shadowday" },
  description: "Book a paid day alongside a real professional in Lagos. See the work, ask honest questions and try one hands-on task before you choose a career.",
  applicationName: SITE_NAME,
  openGraph: { siteName: SITE_NAME, images: [{ url: DEFAULT_OG_IMAGE, width: 1200, height: 630, alt: "Shadowday" }] },
  verification: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION ? { google: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION } : undefined,
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#14213D",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  let signedIn = false;
  try {
    signedIn = !!(await currentSession());
  } catch {
    signedIn = false;
  }
  const settings = await getSettings().catch(() => ({ bannerMessage: "" }));
  return (
    <html lang="en" className={`${inter.variable} ${grotesk.variable}`}>
      <body>
        <a href="#main" className="skip-link">Skip to main content</a>
        <SiteHeader signedIn={signedIn} />
        {settings.bannerMessage ? <div role="status" style={{ background: "var(--ink)", color: "var(--white)", padding: "10px 16px", textAlign: "center" }}>{settings.bannerMessage}</div> : null}
        <main id="main" tabIndex={-1}>{children}</main>
        <SiteFooter />
        <CookieBanner />
        <JsonLd
          data={[
            organizationLd({
              legalName: BUSINESS.legalName,
              tradingName: BUSINESS.tradingName,
              url: SITE_URL,
              email: BUSINESS.supportEmail,
              phone: BUSINESS.phone,
              streetAddress: BUSINESS.streetAddress,
              city: BUSINESS.city,
              region: BUSINESS.region,
              postalCode: BUSINESS.postalCode,
              country: BUSINESS.country,
              logoUrl: `${SITE_URL}${BUSINESS.logoPath}`,
              sameAs: [...BUSINESS.sameAs],
            }),
            websiteLd(SITE_URL, SITE_NAME),
          ]}
        />
      </body>
    </html>
  );
}
