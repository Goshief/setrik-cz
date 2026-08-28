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
  { href: "/muj-nakupni-seznam", label: "Nákupní seznam" },
  { href: "/plan-nakupu", label: "Plán nákupu" },
  { href: "/zrnka", label: "Zrnka" },
];

const PRODUCT_NAV_ITEMS = [
  { href: "/slevy", label: "Kategorie" },
  { href: "/obchody", label: "Obchody" },
] as const;

export function isAppNavItemActive(pathname: string, href: string): boolean {
  return href === "/"
    ? pathname === "/"
    : pathname === href || pathname.startsWith(`${href}/`);
}

export function AppNav({ dbConfigured, navItems = PUBLIC_NAV_ITEMS }: Props) {
  const pathname = usePathname();
  const dbOk = dbConfigured === true;
  const existingHrefs = new Set(navItems.map((item) => item.href));
  const visibleItems = [
    ...PRODUCT_NAV_ITEMS.filter((item) => !existingHrefs.has(item.href)),
    ...navItems,
  ];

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
          <button type="button" className={styles.notificationButton} aria-label="Upozornění">
            <svg aria-hidden="true" className={styles.notificationIcon} xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="m5 11 4-7" />
              <path d="m19 11-4-7" />
              <path d="M2 11h20" />
              <path d="m3.5 11 1.6 7.4a2 2 0 0 0 2 1.6h9.8c.9 0 1.8-.7 2-1.6l1.7-7.4" />
              <path d="m9 11 1 9" />
              <path d="M4.5 15.5h15" />
              <path d="m15 11-1 9" />
            </svg>
            <span className={styles.notificationPing} aria-hidden="true" />
            <span className={styles.notificationDot} aria-hidden="true" />
          </button>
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
