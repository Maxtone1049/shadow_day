import type { Metadata } from "next";
import ConsentFlow from "./ConsentFlow";

export const metadata: Metadata = { title: "Parent or guardian approval", robots: { index: false, follow: false }, referrer: "no-referrer" };

// Opened by a guardian from an SMS link. No sign-in: possession of the link plus
// a one-time code sent to the same phone proves it's the guardian.
export default async function ConsentPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return (
    <div className="container section narrow stack" style={{ maxWidth: 600 }}>
      <h1>Parent or guardian approval</h1>
      <ConsentFlow token={token.slice(0, 200)} />
    </div>
  );
}
