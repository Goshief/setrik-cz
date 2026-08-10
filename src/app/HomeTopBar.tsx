"use client";

import Link from "next/link";
import { useShoppingList } from "@/hooks/useShoppingList";
import { HOME_LANDING } from "./homeCopy";
import landing from "./homeLanding.module.css";
import styles from "./page.module.css";

type Props = {
  variant?: "default" | "landing";
  /** Zaokrouhlený součet orientačních rozdílů z aktuálního feedu (server). */
  todaySavingsKc?: number;
  /** Zobrazit částku v červené liště (landing). */
  showSavings?: boolean;
};

/**
 * Horní lišta: výchozí = Esterka + Nabídková karta; landing = lokalita + dnešní úspora v datech.
 */
export function HomeTopBar({
  variant = "default",
  todaySavingsKc = 0,
  showSavings = false,
}: Props) {
  const { count } = useShoppingList();

  if (variant === "landing") {
    const amount =
      showSavings && todaySavingsKc > 0 ? Math.round(todaySavingsKc) : null;
    return (
      <div className={landing.redBar}>
        <div className={landing.redBarLeft}>
          <span aria-hidden="true">📍</span>
          <span>{HOME_LANDING.locationLabel}</span>
          <span className={landing.redBarChevron} aria-hidden="true">
            ▾
          </span>
        </div>
        <div className={landing.redBarRight}>
          <span className={landing.redBarMuted}>
            {HOME_LANDING.savingsKpiLabel}
          </span>
          <span aria-hidden="true">🪙</span>
          <span className={landing.redBarAmount}>
            {amount != null ? `${amount} Kč` : "—"}
          </span>
          <span className={landing.redBarChevron} aria-hidden="true">
            ▾
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.topBar}>
      <span className={styles.topBarLocal} title="Orientační okolí">
        📍 Praha · 5 km
      </span>
      <Link href="#home-esterka-preview" className={styles.topBarLink}>
        🤖 Esterka
      </Link>
      <Link href="/muj-nakupni-seznam" className={styles.topBarLink}>
        🧾 Nabídková karta
        {count > 0 ? (
          <span className={styles.topBarBadge} aria-label={`${count} položek`}>
            ({count})
          </span>
        ) : null}
      </Link>
    </div>
  );
}
