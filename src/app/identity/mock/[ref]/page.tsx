import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { isMockProvider } from "@/lib/server/identity";
import MockFinish from "./MockFinish";

export const metadata: Metadata = { title: "Test selfie check", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

// Staging only: stands in for the provider's hosted selfie page. 404 elsewhere.
export default async function MockSelfiePage({ params }: { params: Promise<{ ref: string }> }) {
  if (!isMockProvider()) notFound();
  const { ref } = await params;
  if (!/^mock-[0-9a-f-]{36}-[0-3]$/.test(ref)) notFound();
  return (
    <div className="container section narrow stack" style={{ maxWidth: 600 }}>
      <h1>Test selfie check</h1>
      <p className="alert">This is the staging test provider. No real ID check takes place. The result was chosen by the last digit of the test NIN: 1 name mismatch, 2 selfie fails, 3 phone mismatch, anything else passes.</p>
      <MockFinish providerRef={ref} />
    </div>
  );
}
