import type { Metadata } from "next";
import { requirePage } from "@/lib/server/current";
import { getSettings } from "@/lib/server/settings";
import { when } from "@/lib/server/admin";
import AdminShell from "../AdminShell";
import AdminForm from "../AdminForm";

export const metadata: Metadata = { title: "Platform settings", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function AdminSettings() {
  const { actor } = await requirePage({ admin: "settings:manage", next: "/admin/settings" });
  const s = await getSettings();
  return (
    <AdminShell actor={actor} current="/admin/settings">
      <h1>Platform settings</h1>
      {s.updatedBy ? <p className="muted">Last changed {when(s.updatedAt)}. Every change is in the audit log.</p> : null}
      <div className="card">
        <AdminForm path="/admin/settings" method="PUT" submitLabel="Save settings" fields={[
          { name: "bookingsPaused", label: "Pause all new bookings (emergency switch)", type: "checkbox", defaultValue: s.bookingsPaused },
          { name: "signupsPaused", label: "Pause new sign-ups", type: "checkbox", defaultValue: s.signupsPaused },
          { name: "bannerMessage", label: "Site-wide banner (leave empty for none)", defaultValue: s.bannerMessage, hint: "Up to 200 characters, e.g. planned maintenance." },
          { name: "minNoticeHours", label: "Minimum booking notice (hours)", type: "number", defaultValue: s.minNoticeHours },
          { name: "reason", label: "Reason for the change", required: true },
        ]} />
      </div>
      <p className="muted">Prices, commission (20%) and the refund rules are set in the Terms and Refund Policy, so they change with a code release and updated legal pages, not here.</p>
    </AdminShell>
  );
}
