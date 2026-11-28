// Your business details, in ONE place. They appear in the footer, the About
// page, legal pages, emails and search-engine structured data.
// Replace every [PLACEHOLDER] before launch and have a lawyer review the legal pages.

export const BUSINESS = {
  tradingName: "Shadowday",
  legalName: "[REGISTERED COMPANY NAME] Limited",
  cacNumber: "[CAC RC NUMBER]",
  registeredAddress: "[STREET ADDRESS], [CITY], Lagos State, Nigeria",
  streetAddress: "[STREET ADDRESS]",
  city: "Lagos",
  region: "Lagos State",
  postalCode: "[POSTCODE]",
  country: "NG",
  supportEmail: "[support@your-domain]",
  privacyEmail: "[privacy@your-domain]",
  safetyPhone: "[24/7 SAFETY LINE NUMBER]",
  phone: "[BUSINESS PHONE]",
  dpoName: "[DATA PROTECTION OFFICER NAME]",
  dpoEmail: "[dpo@your-domain]",
  ndpcRegistration: "[NDPC REGISTRATION / DCPMI NUMBER, IF APPLICABLE]",
  url: process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.example.com",
  logoPath: "/logo.png",
  sameAs: [] as string[], // add your official social profile URLs here
  legalLastUpdated: "2026-11-25",
} as const;

export const COOKIE_CONSENT_VERSION = "2026-11";
export const CONSENT_TEXT_VERSION = "guardian-2026-11";
