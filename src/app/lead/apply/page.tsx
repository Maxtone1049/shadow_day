import Link from "next/link";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { requirePage } from "@/lib/server/current";
import { latestApplication } from "@/lib/server/lead";
import { activeCities } from "@/lib/server/settings";
import LeadNav from "../LeadNav";
import ApplyForm from "./ApplyForm";

export const metadata: Metadata = { title: "Apply to host", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const STATUS: Record<string, string> = {
  pending: "We're reviewing your application. We usually reply within 5 working days.",
  info_requested: "We need a little more information. Check your email, then update and resend your application below.",
  rejected: "We couldn't approve your application this time. You can apply again 30 days after the decision.",
};

export default async function ApplyPage() {
  const { actor, user } = await requirePage({ next: "/lead/apply" });
  if (actor.roles.includes("lead")) redirect("/lead/listings");
  const app = await latestApplication(actor.id);
  const cities = await activeCities();
  const canApply = user.ageBand === "18+" && (!app || app.status === "info_requested" || (app.status === "rejected" && !!app.decidedAt && Date.now() - app.decidedAt.getTime() > 30 * 86_400_000));
  return (
    <div className="container section narrow stack" style={{ gap: 24 }}>
      {app ? <LeadNav current="/lead/apply" approved={false} /> : null}
      <h1>Apply to host</h1>
      {user.ageBand !== "18+" ? <p className="alert alert-error" role="alert">Leads must be 18 or over.</p> : null}
      {app && STATUS[app.status] ? <p className="alert" style={{ background: "#fff7ed", color: "#7c2d12" }}>{STATUS[app.status]}</p> : null}
      {app?.status === "pending" ? <p>Meanwhile, <Link href="/lead/listings">prepare your listing</Link>. It goes live when you&apos;re approved.</p> : null}
      {canApply ? (
        <>
          <p>We check every Lead&apos;s identity, work and workplace. Your documents are stored privately, seen only by our verification team, and deleted 90 days after our decision. See our <Link href="/legal/privacy">Privacy Policy</Link>.</p>
          <ApplyForm cities={cities} />
        </>
      ) : null}
    </div>
  );
}
