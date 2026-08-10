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
  { href: "/", label: "Dom\u016f" },
  { href: "/akce", label: "Akce" },
  { href: "/muj-nakupni-seznam", label: "Nákupní seznam" },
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
      <div className={styles.trailing} suppressHydrationWarning>
        {dbOk ? <AuthNav /> : null}
        <span
          className={dbOk ? styles.pillOk : styles.pillWarn}
          title={
            dbOk
              ? "Prom\u011bnn\u00e9 Supabase jsou nastaven\u00e9"
              : "V .env.local chyb\u00ed URL nebo kl\u00ed\u010d - data z DB se nena\u010dtou"
          }
        >
          {dbOk ? "DB p\u0159ipojena" : "DB nep\u0159ipojena"}
        </span>
      </div>
    </header>
  );
}
