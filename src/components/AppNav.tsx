"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { AuthNav } from "@/components/AuthNav";
import { AdminNavLink } from "@/components/AdminNavLink";
import { LocationPicker } from "@/components/LocationPicker";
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
  const [locationOpen, setLocationOpen] = useState(false);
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
        <button
          type="button"
          className={styles.location}
          onClick={() => setLocationOpen(true)}
          aria-haspopup="dialog"
          aria-expanded={locationOpen}
        >
          <span aria-hidden="true">📍</span> Nastavit polohu
        </button>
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
      {locationOpen ? (
        <LocationPicker modal onClose={() => setLocationOpen(false)} />
      ) : null}
    </header>
  );
}
