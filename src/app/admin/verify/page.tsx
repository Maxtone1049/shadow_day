import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { currentSession } from "@/lib/server/current";
import { isAdmin } from "@/lib/core/rbac";
import { needsMfa } from "@/lib/server/session";
import { safeNext } from "@/lib/safe-next";
import MfaForm from "./MfaForm";

export const metadata: Metadata = { title: "Two-step verification", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function AdminVerify({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  const target = safeNext(next, "/admin");
  const s = await currentSession();
  if (!s) redirect(`/login?next=${encodeURIComponent(target)}`);
  if (!isAdmin(s.actor)) notFound();
  if (!needsMfa(s.actor)) redirect(target.startsWith("/admin") ? target : "/admin");
  return (
    <div className="container section narrow stack" style={{ maxWidth: 520 }}>
      <h1>Two-step verification</h1>
      <p>Admin access needs a code from your authenticator app every session.</p>
      <MfaForm next={target.startsWith("/admin") ? target : "/admin"} />
    </div>
  );
}
