import type { Metadata } from "next";
import VerifyForm from "./VerifyForm";

export const metadata: Metadata = { title: "Verify your email", robots: { index: false, follow: false } };

export default async function VerifyEmailPage({ searchParams }: { searchParams: Promise<{ email?: string }> }) {
  const { email } = await searchParams;
  return (
    <div className="container section narrow stack" style={{ maxWidth: 480 }}>
      <h1>Check your email</h1>
      <p>We&apos;ve sent a 6-digit code to your email. It expires in 15 minutes. You can&apos;t book until your email is verified.</p>
      <VerifyForm email={(email ?? "").slice(0, 254)} />
    </div>
  );
}
