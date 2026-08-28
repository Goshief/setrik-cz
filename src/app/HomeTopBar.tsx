"use client";

import Link from "next/link";
import { useShoppingList } from "@/hooks/useShoppingList";
import dashboard from "./referenceDashboard.module.css";
import styles from "./page.module.css";

type Props = {
  variant?: "default" | "landing";
  todaySavingsKc?: number;
  showSavings?: boolean;
};

const POPULAR = ["mléko", "máslo", "vejce", "mouka", "banány", "jogurt", "rajčata", "káva"];

export function HomeTopBar({ variant = "default" }: Props) {
  const { count } = useShoppingList();

  if (variant === "landing") {
    return (
      <div className={dashboard.popularStrip} aria-label="Aktuálně populární hledání">
        <span className={dashboard.popularLabel}>Aktuálně populární</span>
        {POPULAR.map((query) => (
          <Link key={query} href={`/akce?q=${encodeURIComponent(query)}`} className={dashboard.popularChip}>
            {query}
          </Link>
        ))}
        <Link href="/akce" className={dashboard.popularChip}>
          Zobrazit více →
        </Link>
      </div>
    );
  }

  return (
    <div className={styles.topBar}>
      <span className={styles.topBarLocal} title="Orientační okolí">
        📍 Praha · 5 km
      </span>
      <Link href="#home-esterka-preview" className={styles.topBarLink}>
        Esterka
      </Link>
      <Link href="/muj-nakupni-seznam" className={styles.topBarLink}>
        Nákupní seznam
        {count > 0 ? (
          <span className={styles.topBarBadge} aria-label={`${count} položek`}>
            ({count})
          </span>
        ) : null}
      </Link>
    </div>
  );
}
