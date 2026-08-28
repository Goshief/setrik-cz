"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { AuthNav } from "@/components/AuthNav";
import { AdminNavLink } from "@/components/AdminNavLink";
import {
  LOCATION_STORAGE_KEY,
  readLocationPreferences,
  type LocationPreferencesValue,
} from "@/components/LocationPreferences";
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

export function formatLocationNavLabel(
  prefs: Pick<LocationPreferencesValue, "city" | "postcode" | "latitude" | "longitude">,
): string {
  const city = prefs.city.trim();
  const postcode = prefs.postcode.trim();
  const manual = [city, postcode].filter(Boolean).join(" · ");
  if (manual) return manual;
  if (prefs.latitude != null && prefs.longitude != null) return "Moje poloha";
  return "Nastavit polohu";
}

export function AppNav({ dbConfigured, navItems = PUBLIC_NAV_ITEMS }: Props) {
  const pathname = usePathname();
  const dbOk = dbConfigured === true;
  const [locationLabel, setLocationLabel] = useState("Nastavit polohu");
  const existingHrefs = new Set(navItems.map((item) => item.href));
  const visibleItems = [
    ...PRODUCT_NAV_ITEMS.filter((item) => !existingHrefs.has(item.href)),
    ...navItems,
  ];

  useEffect(() => {
    const refresh = () => setLocationLabel(formatLocationNavLabel(readLocationPreferences()));
    const onStorage = (event: StorageEvent) => {
      if (event.key === LOCATION_STORAGE_KEY) refresh();
    };

    refresh();
    window.addEventListener("setrik-location-changed", refresh);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener("setrik-location-changed", refresh);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  const locationActive = isAppNavItemActive(pathname, "/poloha");

  return (
    <header className={styles.wrap}>
      <div className={styles.topRow}>
        <Link href="/" className={styles.brand} aria-label="Šetřík – domů">
          Šetřík
        </Link>
        <Link
          href="/poloha"
          className={locationActive ? styles.locationActive : styles.location}
          aria-current={locationActive ? "page" : undefined}
          aria-label={locationLabel === "Nastavit polohu" ? "Nastavit polohu" : `Poloha: ${locationLabel}. Změnit nastavení polohy.`}
          title={locationLabel === "Nastavit polohu" ? "Nastavit polohu" : `Nákupní oblast: ${locationLabel}`}
        >
          <span aria-hidden="true">📍</span>
          <span>{locationLabel}</span>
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
