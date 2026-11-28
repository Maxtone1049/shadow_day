import type { Metadata } from "next";
import PayFlow from "./PayFlow";

export const metadata: Metadata = { title: "Pay for a shadow day", robots: { index: false, follow: false }, referrer: "no-referrer" };

// Opened by a parent or guardian from an SMS link. No sign-in needed.
export default async function PayPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return (
    <div className="container section narrow stack" style={{ maxWidth: 600 }}>
      <h1>Pay for a shadow day</h1>
      <PayFlow token={token.slice(0, 200)} />
    </div>
  );
}
