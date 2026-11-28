import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { requirePage } from "@/lib/server/current";
import { activeCities } from "@/lib/server/settings";
import OrgCreateForm from "./OrgCreateForm";

export const metadata: Metadata = { title: "Set up your school or company", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function NewOrg() {
  const { actor } = await requirePage({ next: "/org/new" });
  if (actor.orgId) redirect("/org");
  const cities = await activeCities();
  return (
    <div className="container section narrow stack" style={{ maxWidth: 560 }}>
      <h1>Set up your school or company</h1>
      <p className="muted">You&apos;ll be the organisation admin. We check every organisation before its first group day, usually within 3 working days.</p>
      <OrgCreateForm cities={cities} />
    </div>
  );
}
