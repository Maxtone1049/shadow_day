import { safeJsonLd } from "@/lib/core/jsonld";
import { cspNonce } from "@/lib/server/current";

// Schema.org structured data. safeJsonLd escapes "<" and friends so no text
// (even text a user typed) can close the script tag. This is the only place
// in the app that uses dangerouslySetInnerHTML, and only for JSON.
export default async function JsonLd({ data }: { data: unknown }) {
  const nonce = await cspNonce();
  // Browsers hide the `nonce` attribute value (clearing it to "") once a CSP
  // header is parsed, so hydration sees "" in the DOM vs the server's nonce.
  return (
    <script
      type="application/ld+json"
      nonce={nonce}
      suppressHydrationWarning
      dangerouslySetInnerHTML={{ __html: safeJsonLd(data) }}
    />
  );
}
