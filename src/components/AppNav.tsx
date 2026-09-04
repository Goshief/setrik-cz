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
  { href: "/plan-nakupu", label: "Plán nákupu" },
  { href: "/zrnka", label: "Zrnka" },
];

const PRIMARY_NAV_HREFS = new Set(PUBLIC_NAV_ITEMS.map((item) => item.href));

export function normalizePrimaryNavItems(
  items: readonly { href: string; label: string }[],
): { href: string; label: string }[] {
  const configured = new Map(
    items
      .filter((item) => PRIMARY_NAV_HREFS.has(item.href))
      .map((item) => [item.href, item]),
  );
  return PUBLIC_NAV_ITEMS.map((fallback) => configured.get(fallback.href) ?? fallback);
}

export function isAppNavItemActive(pathname: string, href: string): boolean {
  return href === "/"
    ? pathname === "/"
    : pathname === href || pathname.startsWith(`${href}/`);
}

export function AppNav({ dbConfigured, navItems = PUBLIC_NAV_ITEMS }: Props) {
  const pathname = usePathname();
  const dbOk = dbConfigured === true;
  const visibleItems = normalizePrimaryNavItems(navItems);

  return (
    <header className={styles.wrap}>
      <div className={styles.topRow}>
        <Link href="/" className={styles.brand} aria-label="Šetřík – domů">
          Šetřík
        </Link>
        <Link
          href="/poloha"
          className={isAppNavItemActive(pathname, "/poloha") ? styles.locationActive : styles.location}
          aria-current={isAppNavItemActive(pathname, "/poloha") ? "page" : undefined}
        >
          <span aria-hidden="true">📍</span> Nastavit polohu
        </Link>
        <form className={styles.search} action="/akce" method="get" role="search">
          <label className={styles.searchLabel} htmlFor="global-offer-search">
            Hledat produkt, značku nebo obchod
          </label>
          <input
            className={styles.searchInput}
            id="global-offer-search"
            name="q"
            type="search"
            placeholder="Hledat produkt, značku nebo obchod"
          />
          <button className={styles.searchButton} type="submit">
            Hledat
          </button>
        </form>
        <div className={styles.trailing} suppressHydrationWarning>
          {dbOk ? <AuthNav /> : null}
        </div>
      </div>

      <nav className={styles.nav} aria-label="Hlavní navigace">
        {visibleItems.map(({ href, label }) => {
          const active = isAppNavItemActive(pathname, href);
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className={active ? styles.itemActive : styles.item}
            >
              {label}
            </Link>
          );
        })}
        <AdminNavLink
          className={
            pathname === "/admin" || pathname.startsWith("/admin/")
              ? styles.itemActive
              : styles.item
          }
        />
      </nav>
    </header>
  );
}
