"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { AuthNav } from "@/components/AuthNav";
import { AdminNavLink } from "@/components/AdminNavLink";
import { trackEvent } from "@/lib/analytics/client";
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

function Icon({ name }: { name: "search" | "heart" | "bell" | "user" | "map" | "cart" | "tag" | "store" | "grid" | "list" | "spark" | "bean" }) {
  const common = { className: styles.icon, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, "aria-hidden": true };
  if (name === "search") return <svg {...common}><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>;
  if (name === "heart") return <svg {...common}><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.6l-1-1a5.5 5.5 0 0 0-7.8 7.8l1 1L12 21l7.8-7.6 1-1a5.5 5.5 0 0 0 0-7.8Z"/></svg>;
  if (name === "bell") return <svg {...common}><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9"/><path d="M10 21h4"/></svg>;
  if (name === "user") return <svg {...common}><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg>;
  if (name === "map") return <svg {...common}><path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/></svg>;
  if (name === "cart") return <svg {...common}><path d="M3 4h2l2.2 10h9.8l2-7H7"/><circle cx="9" cy="19" r="1"/><circle cx="17" cy="19" r="1"/></svg>;
  if (name === "store") return <svg {...common}><path d="M4 10h16l-2-5H6l-2 5Z"/><path d="M5 10v9h14v-9"/><path d="M9 19v-5h6v5"/></svg>;
  if (name === "grid") return <svg {...common}><rect x="4" y="4" width="5" height="5" rx="1"/><rect x="15" y="4" width="5" height="5" rx="1"/><rect x="4" y="15" width="5" height="5" rx="1"/><rect x="15" y="15" width="5" height="5" rx="1"/></svg>;
  if (name === "list") return <svg {...common}><rect x="4" y="5" width="16" height="14" rx="2"/><path d="M8 3v4M16 3v4M4 10h16"/></svg>;
  if (name === "spark") return <svg {...common}><path d="m12 3 1.6 4.4L18 9l-4.4 1.6L12 15l-1.6-4.4L6 9l4.4-1.6L12 3Z"/><path d="m19 15 .8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8L19 15Z"/></svg>;
  if (name === "bean") return <svg {...common}><path d="M18.8 5.2c3.1 3.1 1.7 8.7-2 12.4-3.8 3.8-9.3 5.1-12.4 2-3.1-3.1-1.7-8.7 2-12.4 3.8-3.8 9.3-5.1 12.4-2Z"/><path d="M7 18c3-1 4-4 5-6s3-5 5-6"/></svg>;
  return <svg {...common}><path d="M5 7h14l-1 12H6L5 7Z"/><path d="M9 7a3 3 0 0 1 6 0"/></svg>;
}

function navIcon(href: string) {
  if (href === "/akce") return <Icon name="tag" />;
  if (href === "/obchody") return <Icon name="store" />;
  if (href === "/slevy") return <Icon name="grid" />;
  if (href === "/muj-nakupni-seznam") return <Icon name="heart" />;
  if (href === "/plan-nakupu") return <Icon name="list" />;
  if (href === "/zrnka") return <Icon name="bean" />;
  return <Icon name="spark" />;
}

export function isAppNavItemActive(pathname: string, href: string): boolean {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}

export function AppNav({ dbConfigured, navItems = PUBLIC_NAV_ITEMS }: Props) {
  const pathname = usePathname();
  const dbOk = dbConfigured === true;
  const normalized = navItems.filter((item, index, array) => array.findIndex((candidate) => candidate.href === item.href) === index);

  return (
    <header className={styles.wrap}>
      <div className={styles.topRow}>
        <Link
          href="/"
          className={styles.brand}
          aria-label="Šetřík.cz – domů"
          onClick={() => trackEvent("navigation_clicked", { href: "/", placement: "brand" })}
        >
          <span>Šetřík</span><strong>.cz</strong>
        </Link>
        <form className={styles.search} action="/akce" method="get" role="search">
          <label className={styles.searchLabel} htmlFor="global-offer-search">Hledejte produkt, kategorii nebo obchod</label>
          <Icon name="search" />
          <input className={styles.searchInput} id="global-offer-search" name="q" type="search" placeholder="Hledejte produkt, kategorii nebo obchod..." />
        </form>
        <div className={styles.actions} suppressHydrationWarning>
          <Link
            href="/muj-nakupni-seznam"
            className={styles.actionLink}
            onClick={() => trackEvent("navigation_clicked", { href: "/muj-nakupni-seznam", placement: "favorites" })}
          >
            <Icon name="heart" /><span>Oblíbené</span>
          </Link>
          <button type="button" className={styles.actionLink} aria-label="Upozornění"><Icon name="bell" /><span>Upozornění</span><span className={styles.badge}>2</span></button>
          <div className={styles.account}>{dbOk ? <AuthNav /> : <Link href="/prihlaseni" className={styles.actionLink}><Icon name="user" /><span>Můj účet</span></Link>}</div>
          <Link
            href="/muj-nakupni-seznam"
            className={styles.cartSummary}
            onClick={() => trackEvent("navigation_clicked", { href: "/muj-nakupni-seznam", placement: "cart" })}
          >
            <Icon name="cart" /><span><strong>Můj nákupní seznam</strong><small>Otevřít seznam</small></span>
          </Link>
        </div>
      </div>
      <div className={styles.bottomRow}>
        <nav className={styles.nav} aria-label="Hlavní navigace">
          {normalized.map(({ href, label }) => {
            const active = isAppNavItemActive(pathname, href);
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                className={active ? styles.itemActive : styles.item}
                onClick={() => trackEvent("navigation_clicked", { href, placement: "main_nav" })}
              >
                {navIcon(href)}<span>{label}</span>
              </Link>
            );
          })}
          <AdminNavLink className={pathname === "/admin" || pathname.startsWith("/admin/") ? styles.itemActive : styles.item} />
        </nav>
        <Link
          href="/poloha"
          className={isAppNavItemActive(pathname, "/poloha") ? styles.locationActive : styles.location}
          onClick={() => trackEvent("navigation_clicked", { href: "/poloha", placement: "location" })}
        >
          <Icon name="map" /><span>Nastavit polohu</span><span aria-hidden="true">⌄</span>
        </Link>
      </div>
    </header>
  );
}
