"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { AuthNav } from "@/components/AuthNav";
import { AdminNavLink } from "@/components/AdminNavLink";
import styles from "./AppNav.module.css";

type Props = {
  dbConfigured?: boolean;
  navItems?: { href: string; label: string }[];
};

export const PUBLIC_NAV_ITEMS: { href: string; label: string }[] = [
  { href: "/", label: "Domů" },
  { href: "/akce", label: "Akce" },
  { href: "/letaky", label: "Letáky" },
  { href: "/muj-nakupni-seznam", label: "Nákupní seznam" },
  { href: "/zrnka", label: "Zrnka" },
];

export function isAppNavItemActive(pathname: string, href: string): boolean {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}

export function AppNav({ dbConfigured, navItems = PUBLIC_NAV_ITEMS }: Props) {
  const pathname = usePathname();
  const dbOk = dbConfigured === true;
  const shoppingPage = pathname === "/muj-nakupni-seznam" || pathname.startsWith("/muj-nakupni-seznam/");
  const visibleItems = shoppingPage
    ? [
        { href: "/akce", label: "％ Akce" },
        { href: "/letaky", label: "▤ Letáky" },
        { href: "/obchody", label: "⌖ Obchody" },
        { href: "/akce", label: "▦ Kategorie" },
        { href: "/muj-nakupni-seznam", label: "🛒 Nákupní seznam" },
        { href: "/mapa", label: "⬡ Mapa výhod" },
      ]
    : navItems.filter(({ href }) => href !== "/plan-nakupu");

  return (
    <header className={styles.wrap}>
      <div className={styles.topRow}>
        <Link href="/" className={`${styles.brand} ${styles.brandWrap}`} aria-label="Šetřík – domů">
          <span className={styles.brandMark} aria-hidden="true">✦</span>
          <span className={styles.brandText}><strong>Šetřík</strong><small>Chytré nákupy. Větší úspory.</small></span>
        </Link>
        <form className={styles.search} action="/akce" method="get" role="search">
          <label className={styles.searchLabel} htmlFor="global-offer-search">Hledat produkty, kategorie nebo obchody</label>
          <input className={styles.searchInput} id="global-offer-search" name="q" type="search" placeholder="Hledejte produkty, kategorie nebo obchody…" />
          <button className={styles.searchButton} type="submit" aria-label="Hledat">⌕</button>
        </form>
        <Link href="/poloha" className={isAppNavItemActive(pathname, "/poloha") ? styles.locationActive : styles.location} aria-current={isAppNavItemActive(pathname, "/poloha") ? "page" : undefined}>
          <span className={styles.locationDot} aria-hidden="true">●</span>
          <span><strong>Poloha</strong><small>Nastavit polohu</small></span>
        </Link>
        <div className={styles.trailing} suppressHydrationWarning>
          {shoppingPage ? (
            <div className={styles.shoppingQuickLinks} aria-label="Rychlé odkazy">
              <Link href="/zrnka">♡ Oblíbené</Link>
              <Link href="/muj-nakupni-seznam">☷ Seznamy</Link>
            </div>
          ) : null}
          {dbOk ? <AuthNav /> : null}
        </div>
      </div>
      <nav className={styles.nav} aria-label="Hlavní navigace">
        {visibleItems.map(({ href, label }) => {
          const active = isAppNavItemActive(pathname, href);
          return <Link key={href} href={href} aria-current={active ? "page" : undefined} className={active ? styles.itemActive : styles.item}>{label}</Link>;
        })}
        <AdminNavLink className={pathname === "/admin" || pathname.startsWith("/admin/") ? styles.itemActive : styles.item} />
      </nav>    </header>
  );
}
