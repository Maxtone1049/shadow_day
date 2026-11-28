import Link from "next/link";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Page not found", robots: { index: false } };

export default function NotFound() {
  return (
    <div className="container section narrow stack">
      <h1>We can&apos;t find that page</h1>
      <p>It may have moved, or the link may be wrong.</p>
      <ul>
        <li><Link href="/">Home</Link></li>
        <li><Link href="/careers">Find a career to shadow</Link></li>
        <li><Link href="/contact">Contact us</Link></li>
      </ul>
    </div>
  );
}
