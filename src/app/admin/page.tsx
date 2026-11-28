import type { Metadata } from "next";
import { requirePage } from "@/lib/server/current";
import Link from "next/link";
import { C } from "@/lib/server/db";
import AdminShell from "./AdminShell";

export const metadata: Metadata = { title: "Admin", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function AdminHome() {
  const { actor } = await requirePage({ admin: "audit:read", next: "/admin" });
  const start = new Date(); start.setUTCHours(0, 0, 0, 0);
  const end = new Date(start.getTime() + 86_400_000);
  // Counts only: no personal data on the overview.
  const [today, openSos, pendingLeads, pendingConsent, disputes, support, reports, payouts, refundsDue, orgs] = await Promise.all([
    (await C.bookings()).countDocuments({ startsAt: { $gte: start, $lt: end }, status: { $in: ["confirmed", "checked_in"] } }),
    (await C.safety()).countDocuments({ status: "open" }),
    (await C.leadApps()).countDocuments({ status: "pending" }),
    (await C.bookings()).countDocuments({ status: "pending_consent" }),
    (await C.disputes()).countDocuments({ status: "open" }),
    (await C.support()).countDocuments({ status: "open" }),
    (await C.reports()).countDocuments({ status: "open" }),
    (await C.payouts()).countDocuments({ status: "pending_approval" }),
    (await C.bookings()).countDocuments({ refundDueMinor: { $gt: 0 } }),
    (await C.orgs()).countDocuments({ verifiedAt: null }),
  ]);
  const tiles = [
    { label: "Open SOS cases", value: openSos, href: "/admin/safety" },
    { label: "Shadow days today", value: today, href: "/admin/bookings" },
    { label: "Support requests open", value: support, href: "/admin/support" },
    { label: "Lead applications waiting", value: pendingLeads, href: "/admin/leads" },
    { label: "Disputes open", value: disputes, href: "/admin/disputes" },
    { label: "Content reports open", value: reports, href: "/admin/moderation" },
    { label: "Payouts to approve", value: payouts, href: "/admin/payouts" },
    { label: "Refunds needing a retry", value: refundsDue, href: "/admin/payouts" },
    { label: "Organisations to verify", value: orgs, href: "/admin/orgs" },
    { label: "Bookings waiting for guardian", value: pendingConsent, href: "/admin/bookings?status=pending_consent" },
  ];
  return (
    <AdminShell actor={actor} current="/admin">
      <h1>Admin overview</h1>
      <div className="grid">
        {tiles.map((t) => (
          <div key={t.label} className="card stack" style={{ border: t.label === "Open SOS cases" && t.value > 0 ? "2px solid var(--danger)" : undefined }}>
            <span className="muted">{t.label}</span>
            <strong style={{ fontSize: "2rem" }}>{t.value}</strong>
            <Link href={t.href}>Open<span className="sr-only"> {t.label}</span></Link>
          </div>
        ))}
      </div>
    </AdminShell>
  );
}
