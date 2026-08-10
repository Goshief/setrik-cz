import { formatDiffAmountLabel, HLEDANI_QUICK_SUMMARY } from "./homeCopy";
import styles from "./hledaniResults.module.css";

type Props = {
  amountKc: number;
  showStrongNumber: boolean;
};

/**
 * Sekce C.2 — mini KPI (stejná logika čísla jako domovská karta).
 */
export function HledaniQuickSummary({ amountKc, showStrongNumber }: Props) {
  const showAmount = showStrongNumber && amountKc > 0;

  return (
    <section
      className={styles.hledaniQuickSummary}
      aria-labelledby="hledani-quick-summary-title"
    >
      <h2 id="hledani-quick-summary-title" className={styles.hledaniQuickSummaryTitle}>
        {HLEDANI_QUICK_SUMMARY.title}
      </h2>
      <p
        className={
          showAmount
            ? styles.hledaniQuickSummaryAmount
            : styles.hledaniQuickSummaryAmountMuted
        }
        aria-live="polite"
      >
        {showAmount ? (
          <>{formatDiffAmountLabel(amountKc)}</>
        ) : (
          "—"
        )}
      </p>
      <p className={styles.hledaniQuickSummaryFoot}>{HLEDANI_QUICK_SUMMARY.foot}</p>
    </section>
  );
}
