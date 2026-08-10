import Link from "next/link";
import { HLEDANI_ESTERKA } from "./homeCopy";
import styles from "./hledaniResults.module.css";

/**
 * E.1 — nenápadný horní pás (doporučeno), odkaz na plný přehled / Premium dráhu.
 */
export function HledaniEsterkaTop() {
  return (
    <aside className={styles.esterkaTop} aria-labelledby="hledani-esterka-top-title">
      <p id="hledani-esterka-top-title" className={styles.esterkaTopTitle}>
        {HLEDANI_ESTERKA.topTitle}
      </p>
      <p className={styles.esterkaTopQuote}>{HLEDANI_ESTERKA.topQuote}</p>
      <Link href="/zrnka" className={styles.esterkaTopCta}>
        <span aria-hidden="true">🔒</span> {HLEDANI_ESTERKA.topCta}
      </Link>
      <p className={styles.esterkaTopMicro}>{HLEDANI_ESTERKA.topMicro}</p>
    </aside>
  );
}
