import Link from "next/link";
import type { Metadata } from "next";
import LoginForm from "./LoginForm";
import { safeNext } from "@/lib/safe-next";

export const metadata: Metadata = { title: "Sign in", robots: { index: false, follow: false } };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  return (
    <div className="container section narrow stack" style={{ maxWidth: 480 }}>
      <h1>Sign in</h1>
      <LoginForm next={safeNext(next)} />
      <p>New to Shadowday? <Link href="/signup">Create an account</Link></p>
      <p><Link href="/verify-email">Verify your email</Link> · <Link href="/contact">Can&apos;t sign in?</Link></p>
    </div>
  );
}
