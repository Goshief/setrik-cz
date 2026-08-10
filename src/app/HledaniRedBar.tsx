"use client";

import Link from "next/link";
import { useShoppingList } from "@/hooks/useShoppingList";
import { HLEDANI_PAGE } from "./homeCopy";
import styles from "./hledaniPage.module.css";

export function HledaniRedBar() {
  const { count } = useShoppingList();

  return (
    <header className={styles.redBar} aria-label="Kontext hledání">
      <div className={styles.redBarLeft}>{HLEDANI_PAGE.locationShort}</div>
      <div className={styles.redBarCenter}>
        <Link
          href="/zrnka"
          className={styles.esterkaAvatar}
          title="Esterka"
          aria-label="Esterka"
        >
          👩‍💼
        </Link>
      </div>
      <div className={styles.redBarRight}>
        <Link
          href="/zrnka"
          className={styles.redBarIconBtn}
          aria-label={HLEDANI_PAGE.chatAria}
          title={HLEDANI_PAGE.chatAria}
        >
          💬
        </Link>
        <Link
          href="/muj-nakupni-seznam"
          className={styles.redBarCartLink}
          aria-label="Nákupní košík"
          title="Nákupní košík"
        >
          <span aria-hidden="true">🛒</span>
          {count > 0 ? (
            <span className={styles.cartBadge}>{count > 99 ? "99+" : count}</span>
          ) : null}
        </Link>
      </div>
    </header>
  );
}
