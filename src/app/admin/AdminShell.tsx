import Link from "next/link";
import { can, type Actor, type Permission } from "@/lib/core/rbac";

// Admin navigation, grouped as in the design. It shows only what this admin's
// role allows; every admin page and API route still checks on the server.
type Item = { href: string; label: string; perms: Permission[] };
const GROUPS: { title: string; items: Item[] }[] = [
  { title: "Operations", items: [
    { href: "/admin", label: "Overview", perms: ["audit:read"] },
    { href: "/admin/safety", label: "Safety and SOS", perms: ["safety:manage"] },
    { href: "/admin/guardians", label: "Guardian checks", perms: ["safety:manage"] },
    { href: "/admin/claims", label: "Insurance claims", perms: ["claims:manage"] },
    { href: "/admin/support", label: "Support inbox", perms: ["support:manage"] },
    { href: "/admin/leads", label: "Lead approvals", perms: ["lead:approve"] },
    { href: "/admin/lead-directory", label: "Leads", perms: ["user:read:any"] },
    { href: "/admin/users", label: "Users and guardians", perms: ["user:read:any"] },
    { href: "/admin/bookings", label: "Bookings", perms: ["booking:read:any"] },
    { href: "/admin/disputes", label: "Reports and disputes", perms: ["booking:refund"] },
    { href: "/admin/orgs", label: "Schools and employers", perms: ["org:read:any"] },
  ] },
  { title: "Money and growth", items: [
    { href: "/admin/payouts", label: "Payouts and refunds", perms: ["payout:read"] },
    { href: "/admin/finance", label: "Finance and invoices", perms: ["finance:read"] },
    { href: "/admin/drops", label: "Shadow Drops", perms: ["drops:manage"] },
    { href: "/admin/catalog", label: "Careers and cities", perms: ["catalog:manage"] },
    { href: "/admin/moderation", label: "Moderation", perms: ["content:moderate"] },
    { href: "/admin/analytics", label: "Analytics", perms: ["audit:read"] },
    { href: "/admin/seo", label: "SEO and sitemap", perms: ["seo:manage"] },
  ] },
  { title: "System", items: [
    { href: "/admin/comms", label: "Messages and alerts", perms: ["comms:manage"] },
    { href: "/admin/settings", label: "Platform settings", perms: ["settings:manage"] },
    { href: "/admin/team", label: "Admin team and roles", perms: ["team:manage"] },
    { href: "/admin/audit", label: "Audit log", perms: ["audit:read"] },
  ] },
];

export default function AdminShell({ actor, current, children }: { actor: Actor; current: string; children: React.ReactNode }) {
  return (
    <div className="admin-layout">
      <nav aria-label="Admin" className="admin-nav">
        <p style={{ fontWeight: 700, margin: "0 0 12px" }}>Shadowday <span className="admin-badge">Admin</span></p>
        {GROUPS.map((g) => {
          const items = g.items.filter((i) => i.perms.some((p) => can(actor, p)));
          if (items.length === 0) return null;
          return (
            <div key={g.title} className="stack" style={{ gap: 2, marginBottom: 14 }}>
              <span className="admin-group">{g.title}</span>
              <ul style={{ listStyle: "none", padding: 0, margin: 0 }}>
                {items.map((n) => (
                  <li key={n.href}>
                    <Link href={n.href} aria-current={current === n.href ? "page" : undefined} className="admin-link">{n.label}</Link>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </nav>
      <div className="admin-main stack" style={{ gap: 24 }}>{children}</div>
    </div>
  );
}
