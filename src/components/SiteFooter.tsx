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
 * Globální patička Šetříku; zachovává původní značku a vizuální styl.
 */
export function SiteFooter({
  legalLabel = "Podmínky užívání",
  note = "Šetřík je nezávislá informační služba pro orientační porovnání letákových nabídek. Ceny, dostupnost a podmínky akcí si před nákupem vždy ověřte přímo u obchodníka. Šetřík není prodejcem zboží ani oficiální službou obchodních řetězců.",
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
  const baseItems = links && links.length > 0
    ? links
    : [{ href: legalHref || "/podminky", label: legalLabel }];
  const items = [
    ...baseItems,
    ...[["/podminky", "Podmínky užívání"], ["/soukromi", "Ochrana osobních údajů"], ["/cookies", "Zásady používání cookies"]]
      .filter(([href]) => !baseItems.some((item) => item.href === href))
      .map(([href, label]) => ({ href, label })),
  ];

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
        <p className={styles.note}>Provozovatelka: Klára Konečná · IČO: 03264181 · Bohdalice 65, 683 41 Bohdalice-Pavlovice, Česká republika.</p>
        <p className={styles.note}>© 2026 Šetřík. Všechna práva vyhrazena.</p>
      </div>
    </footer>
  );
}
