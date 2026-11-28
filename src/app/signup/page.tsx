import Link from "next/link";
import type { Metadata } from "next";
import SignupForm from "./SignupForm";

export const metadata: Metadata = { title: "Create your account", robots: { index: false, follow: true } };

const INTRO: Record<string, string> = {
  lead: "Create your account first. After you verify your email, choose Host as a Lead in your account to apply. We check your ID, work and workplace.",
  school: "Create your account with your school email. After you verify it, choose Set up a school or company in your account. We verify your school before your first group booking.",
  employer: "Create your account with your work email. After you verify it, choose Set up a school or company in your account.",
};

export default async function SignupPage({ searchParams }: { searchParams: Promise<{ for?: string }> }) {
  const { for: who } = await searchParams;
  const intro = who && INTRO[who];
  return (
    <div className="container section narrow stack" style={{ maxWidth: 520 }}>
      <h1>Create your account</h1>
      {intro ? <p className="muted">{intro}</p> : <p className="muted">We only ask for what we need. No date of birth, no home address.</p>}
      <SignupForm />
      <p>Already have an account? <Link href="/login">Sign in</Link></p>
    </div>
  );
}
