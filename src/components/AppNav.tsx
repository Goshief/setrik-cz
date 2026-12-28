"use client";

import Link from "next/link";
import { MapPin, Search } from "lucide-react";
import { SocialLinks } from "@/components/SocialLinks";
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
  // The shopping list renders its own full-width header and navigation.
  // Do not render the global header there a second time.
  if (shoppingPage) return null;
  const visibleItems = navItems.filter(({ href }) => href !== "/plan-nakupu").map((item) => item.href === "/mapa" ? { ...item, label: "Mapa" } : item);

  return (
    <header className={styles.wrap}>
      <div className={styles.topRow}>
        <Link prefetch={false} href="/" className={`${styles.brand} ${styles.brandWrap}`} aria-label="Šetřík – domů">
          <img className={styles.brandLogo} src="/setrik-logo.svg" alt="" width="44" height="44" />
          <span className={styles.brandText}><strong>Šetřík</strong><small>Chytré nákupy. Větší úspory.</small></span>
        </Link>
        <form className={styles.search} action="/akce" method="get" role="search">
          <label className={styles.searchLabel} htmlFor="global-offer-search">Hledat produkty, kategorie nebo obchody</label>
          <input className={styles.searchInput} id="global-offer-search" name="q" type="search" placeholder="Hledejte produkty, kategorie nebo obchody…" />
          <button className={styles.searchButton} type="submit" aria-label="Hledat"><Search size={19} aria-hidden="true" /></button>
        </form>
        <Link prefetch={false} href="/poloha" aria-label="Nastavit polohu" className={isAppNavItemActive(pathname, "/poloha") ? styles.locationActive : styles.location} aria-current={isAppNavItemActive(pathname, "/poloha") ? "page" : undefined}>
          <span className={styles.locationDot} aria-hidden="true"><MapPin size={19} /></span>
          <span><strong>Poloha</strong><small>Nastavit polohu</small></span>
        </Link>
        <div className={styles.trailing} suppressHydrationWarning>
          {shoppingPage ? (
            <div className={styles.shoppingQuickLinks} aria-label="Rychlé odkazy">
              <Link prefetch={false} href="/zrnka">♡ Oblíbené</Link>
              <Link prefetch={false} href="/muj-nakupni-seznam">☷ Seznamy</Link>
            </div>
          ) : null}
          <SocialLinks compact />
          {dbOk ? <AuthNav /> : null}
        </div>
      </div>
      <nav className={styles.nav} aria-label="Hlavní navigace">
        {visibleItems.map(({ href, label }) => {
          const active = isAppNavItemActive(pathname, href);
          return <Link prefetch={false} key={href} href={href} aria-current={active ? "page" : undefined} className={active ? styles.itemActive : styles.item}>{label}</Link>;
        })}
        <AdminNavLink className={pathname === "/admin" || pathname.startsWith("/admin/") ? styles.itemActive : styles.item} />
      </nav>    </header>
  );
}
