import { formatDiffAmountLabel, HOME_MAIN_KPI } from "./homeCopy";
import styles from "./page.module.css";

type Props = {
  /** Zaokrouhlený součet možného rozdílu z aktuálního výběru tabulky */
  amountKc: number;
  /** Má smysl zobrazit číslo (jsou řádky s doloženým rozdílem) */
  showStrongNumber: boolean;
};

/**
 * Hlavní marketingová karta — silné číslo + právně bezpečné texty.
 */
export function HomeMainKpiCard({ amountKc, showStrongNumber }: Props) {
  return (
    <section
      className={styles.mainKpiCard}
      aria-labelledby="home-main-kpi-heading"
    >
      <p className={styles.mainKpiEyebrow} aria-hidden="true">
        💰
      </p>
      <h1 id="home-main-kpi-heading" className={styles.mainKpiHeading}>
        {HOME_MAIN_KPI.title}
      </h1>
      <p className={styles.mainKpiNumber} aria-live="polite">
        {showStrongNumber && amountKc > 0 ? (
          <>{formatDiffAmountLabel(amountKc)}</>
        ) : (
          <span className={styles.mainKpiNumberMuted}>—</span>
        )}
      </p>
      <p className={styles.mainKpiSub}>{HOME_MAIN_KPI.sub}</p>
      <p className={styles.mainKpiFoot}>{HOME_MAIN_KPI.foot}</p>
    </section>
  );
}
