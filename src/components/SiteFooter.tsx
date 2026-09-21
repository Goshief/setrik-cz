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
  note = "Služba Šetřík zobrazuje orientační přehledy z letákových dat. Úplné znění práv a povinností uživatele i provozovatele je v dokumentu Podmínky užívání.",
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
        <nav className={styles.links} aria-label="Právní informace">
          {items.map((item) => (
            <Link key={`${item.href}-${item.label}`} href={item.href}>
              {item.label}
            </Link>
          ))}
        </nav>
        <p className={styles.note}>{note}</p>
        <p className={styles.note}>© 2026 Šetřík. Všechna práva vyhrazena.</p>
      </div>
    </footer>
  );
}
