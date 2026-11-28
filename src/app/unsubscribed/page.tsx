import Link from "next/link";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Email preferences", robots: { index: false, follow: false } };

export default async function Unsubscribed({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  return (
    <div className="container section narrow stack">
      <h1>{error ? "That link didn't work" : "You're unsubscribed"}</h1>
      {error ? (
        <p>The link may have expired. You can turn off marketing emails in <Link href="/account#emails">your account</Link> instead.</p>
      ) : (
        <p>You won&apos;t get marketing emails from us any more. We&apos;ll still send emails about your bookings and account, which you need. You can change this any time in <Link href="/account#emails">your account</Link>.</p>
      )}
      <Link href="/">Back to the home page</Link>
    </div>
  );
}
