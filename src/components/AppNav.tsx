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
  { href: "/akce", label: "Akce dnes" },
  { href: "/obchody", label: "Obchody" },
  { href: "/slevy", label: "Kategorie" },
  { href: "/muj-nakupni-seznam", label: "Moje produkty" },
  { href: "/plan-nakupu", label: "Plán nákupu" },
  { href: "/zrnka", label: "Zrnka" },
];

export function isAppNavItemActive(pathname: string, href: string): boolean {
  return href === "/"
    ? pathname === "/"
    : pathname === href || pathname.startsWith(`${href}/`);
}

export function AppNav({ dbConfigured, navItems = PUBLIC_NAV_ITEMS }: Props) {
  const pathname = usePathname();
  const dbOk = dbConfigured === true;

  return (
    <header className={styles.wrap}>
      <div className={styles.shell}>
        <div className={styles.topRow}>
          <Link href="/" className={styles.brand} aria-label="Šetřík.cz – domů">
            <span>Šetřík</span><strong>.cz</strong>
          </Link>

          <form className={styles.search} action="/akce" method="get" role="search">
            <label className={styles.searchLabel} htmlFor="global-offer-search">
              Hledejte produkt, kategorii nebo obchod
            </label>
            <span className={styles.searchIcon} aria-hidden="true">⌕</span>
            <input
              className={styles.searchInput}
              id="global-offer-search"
              name="q"
              type="search"
              placeholder="Hledejte produkt, kategorii nebo obchod..."
            />
          </form>

          <div className={styles.actions}>
            <Link href="/muj-nakupni-seznam" className={styles.actionLink}>♡ Oblíbené</Link>
            <Link href="/zrnka" className={styles.actionLink}>♧ Upozornění</Link>
            <div className={styles.trailing} suppressHydrationWarning>
              {dbOk ? <AuthNav /> : <Link href="/prihlaseni" className={styles.actionLink}>♙ Můj účet</Link>}
            </div>
          </div>
        </div>

        <div className={styles.bottomRow}>
          <nav className={styles.nav} aria-label="Hlavní navigace">
            {navItems.map(({ href, label }) => {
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

          <Link
            href="/poloha"
            className={isAppNavItemActive(pathname, "/poloha") ? styles.locationActive : styles.location}
            aria-current={isAppNavItemActive(pathname, "/poloha") ? "page" : undefined}
          >
            <span aria-hidden="true">⌖</span> Nastavit polohu <span aria-hidden="true">⌄</span>
          </Link>
        </div>
      </div>
    </header>
  );
}
