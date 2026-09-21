"use client";

import Link from "next/link";
import { SocialLinks } from "@/components/SocialLinks";
import { usePathname } from "next/navigation";
import styles from "./SiteFooter.module.css";

export type SiteFooterLink = {
  href: string;
  label: string;
};

/**
 * Globální patička — odkaz na úplné podmínky (právní minimum napříč app).
 */
export function SiteFooter({
  legalLabel = "Podmínky užívání",
  note = "Šetřík je nezávislá srovnávací služba, nikoli prodejce zboží ani oficiální služba obchodních řetězců.",
  legalHref = "/podminky",
  links,
}: {
  legalLabel?: string;
  note?: string;
  legalHref?: string;
  links?: SiteFooterLink[];
}) {
  const pathname = usePathname();
  // The shopping-list page includes its own compact legal footer.
  if (pathname === "/muj-nakupni-seznam" || pathname.startsWith("/muj-nakupni-seznam/")) return null;
  const items =
    links && links.length > 0
      ? links
      : [{ href: legalHref || "/podminky", label: legalLabel }, { href: "/soukromi", label: "Ochrana osobních údajů" }];

  return (
    <footer className={styles.footer}>
      <div className={styles.inner}>
        <div className={styles.brandRow}>
          <Link href="/" className={styles.brand} aria-label="Šetřík – domů">
            <img src="/setrik-logo.svg" alt="" width="38" height="38" />
            <strong>Šetřík</strong>
          </Link>
          <SocialLinks />
        </div>
        <div className={styles.linkGroups}>
          <nav className={styles.links} aria-label="Společnost">
            <strong>Společnost</strong>
            <Link href="/o-nas">O nás</Link>
            <Link href="/kariera">Kariéra</Link>
            <Link href="/pro-media">Pro média</Link>
          </nav>
          <nav className={styles.links} aria-label="Podpora">
            <strong>Podpora</strong>
            <Link href="/faq">Nápověda / FAQ</Link>
            <Link href="/kontakt">Kontakt</Link>
            <Link href="/nahlasit">Nahlásit problém</Link>
            <Link href="/mapa-stranek">Mapa stránek</Link>
          </nav>
          <nav className={styles.links} aria-label="Právní">
            <strong>Právní</strong>
            {items.map((item) => (
              <Link key={`${item.href}-${item.label}`} href={item.href}>
                {item.label}
              </Link>
            ))}
            <Link href="/cookies">Cookies</Link>
          </nav>
        </div>
        <p className={styles.note}>{note}</p>
      </div>
    </footer>
  );
}
