"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/careers", label: "Find a career" },
  { href: "/for-schools", label: "For schools" },
  { href: "/for-employers", label: "For employers" },
  { href: "/become-a-lead", label: "Become a Lead" },
  { href: "/safety", label: "Safety" },
];

// Works without JavaScript: the mobile menu is a native <details> element,
// fully usable with a keyboard and screen reader. When JS runs, it also closes
// automatically on route changes, link clicks, Escape, or outside taps.
export default function SiteHeader({ signedIn }: { signedIn: boolean }) {
  const pathname = usePathname();
  const menuRef = useRef<HTMLDetailsElement>(null);

  const closeMenu = () => {
    if (menuRef.current) menuRef.current.open = false;
  };

  useEffect(() => {
    closeMenu();
  }, [pathname]);

  useEffect(() => {
    const onPointerDown = (e: PointerEvent) => {
      const el = menuRef.current;
      if (el?.open && e.target instanceof Node && !el.contains(e.target)) el.open = false;
    };
    const onKeyDown = (e: KeyboardEvent) => {
      const el = menuRef.current;
      if (e.key === "Escape" && el?.open) el.open = false;
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  return (
    <header
      className="site-header"
      onClick={(e) => {
        if (e.target instanceof Element && e.target.closest("a")) closeMenu();
      }}
    >
      <div className="container bar">
        <Link href="/" className="brand" aria-label="Shadowday home">Shadowday</Link>
        <nav aria-label="Main" className="desktop-nav">
          <ul className="nav-links">
            {LINKS.map((l) => <li key={l.href}><Link href={l.href}>{l.label}</Link></li>)}
          </ul>
        </nav>
        <div className="row desktop-nav">
          {signedIn ? (
            <Link href="/account" className="btn btn-secondary">My account</Link>
          ) : (
            <>
              <Link href="/login">Sign in</Link>
              <Link href="/signup" className="btn btn-primary">Get started</Link>
            </>
          )}
        </div>
        <details className="mobile-nav" ref={menuRef}>
          <summary aria-label="Open menu"><span className="menu-icon" aria-hidden="true" />Menu</summary>
          <nav aria-label="Main mobile">
            <ul>
              {LINKS.map((l) => <li key={l.href}><Link href={l.href}>{l.label}</Link></li>)}
              <li>{signedIn ? <Link href="/account">My account</Link> : <Link href="/login">Sign in</Link>}</li>
            </ul>
            {signedIn ? null : <Link href="/signup" className="btn btn-primary mobile-cta">Get started</Link>}
          </nav>
        </details>
      </div>
    </header>
  );
}
