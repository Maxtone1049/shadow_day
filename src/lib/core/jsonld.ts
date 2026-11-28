// Structured data (schema.org) for search engines, serialised safely so that
// user-written text can never break out of the <script> tag.

export function safeJsonLd(data: unknown): string {
  const LS = String.fromCharCode(0x2028);
  const PS = String.fromCharCode(0x2029);
  return JSON.stringify(data)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026")
    .split(LS).join("\\u2028")
    .split(PS).join("\\u2029");
}

export type BusinessDetails = {
  legalName: string;
  tradingName: string;
  url: string;
  email: string;
  phone: string;
  streetAddress: string;
  city: string;
  region: string;
  postalCode: string;
  country: string;
  logoUrl: string;
  sameAs: string[];
};

export function organizationLd(b: BusinessDetails) {
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: b.tradingName,
    legalName: b.legalName,
    url: b.url,
    logo: b.logoUrl,
    email: b.email,
    telephone: b.phone,
    address: {
      "@type": "PostalAddress",
      streetAddress: b.streetAddress,
      addressLocality: b.city,
      addressRegion: b.region,
      postalCode: b.postalCode,
      addressCountry: b.country,
    },
    sameAs: b.sameAs,
  };
}

export function websiteLd(url: string, name: string) {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name,
    url,
    potentialAction: {
      "@type": "SearchAction",
      target: { "@type": "EntryPoint", urlTemplate: `${url}/careers?q={search_term_string}` },
      "query-input": "required name=search_term_string",
    },
  };
}

/**
 * A shadow day listing. Ratings are only included when real, verified
 * reviews exist (never invented), as Google's review guidelines require.
 */
export function listingLd(input: {
  url: string;
  title: string;
  description: string;
  city: string;
  priceNaira: number;
  currency?: "NGN" | "GBP" | "USD";
  imageUrl?: string;
  ratingValue?: number;
  reviewCount?: number;
}) {
  const ld: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "Service",
    name: input.title,
    description: input.description,
    url: input.url,
    areaServed: { "@type": "City", name: input.city },
    provider: { "@type": "Organization", name: "Shadowday" },
    offers: {
      "@type": "Offer",
      price: input.priceNaira.toFixed(2),
      priceCurrency: input.currency ?? "NGN",
      availability: "https://schema.org/InStock",
      url: input.url,
    },
  };
  if (input.imageUrl) ld.image = input.imageUrl;
  if (input.ratingValue && input.reviewCount && input.reviewCount >= 1) {
    ld.aggregateRating = { "@type": "AggregateRating", ratingValue: input.ratingValue.toFixed(1), reviewCount: input.reviewCount };
  }
  return ld;
}

export function breadcrumbLd(items: { name: string; url: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((it, i) => ({ "@type": "ListItem", position: i + 1, name: it.name, item: it.url })),
  };
}

export function faqLd(items: { q: string; a: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: items.map((it) => ({ "@type": "Question", name: it.q, acceptedAnswer: { "@type": "Answer", text: it.a } })),
  };
}
