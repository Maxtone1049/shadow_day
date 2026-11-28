import Link from "next/link";

const ITEMS = [
  { href: "/lead", label: "Hosting" },
  { href: "/lead/listings", label: "My listings" },
  { href: "/lead/earnings", label: "Earnings and payouts" },
];

export default function LeadNav({ current, approved = true }: { current: string; approved?: boolean }) {
  const items = approved ? ITEMS : [{ href: "/lead/apply", label: "Application" }, ITEMS[1]];
  return (
    <nav aria-label="Lead" className="row" style={{ borderBottom: "1px solid var(--line)", paddingBottom: 12 }}>
      {items.map((i) => (
        <Link key={i.href} href={i.href} aria-current={current === i.href ? "page" : undefined} style={{ fontWeight: current === i.href ? 700 : 500 }}>{i.label}</Link>
      ))}
    </nav>
  );
}
