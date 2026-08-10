import { HLEDANI_LEGAL_J } from "./homeCopy";
import styles from "./hledaniResults.module.css";

/**
 * J. — stručné shrnutí právní role stránky (není katalog / leták / e-shop).
 */
export function HledaniLegalSummary() {
  const { summaryTitle, pageIntro, notList, isLead, isLine } = HLEDANI_LEGAL_J;
  return (
    <section
      className={styles.hledaniLegalSummary}
      aria-labelledby="hledani-legal-j-title"
    >
      <h2 id="hledani-legal-j-title" className={styles.hledaniLegalSummaryTitle}>
        {summaryTitle}
      </h2>
      <p className={styles.hledaniLegalSummaryIntro}>{pageIntro}</p>
      <ul className={styles.hledaniLegalSummaryNot}>
        {notList.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
      <p className={styles.hledaniLegalSummaryIs}>
        <span className={styles.hledaniLegalSummaryLead}>{isLead}</span>{" "}
        <span>{isLine}</span>
      </p>
    </section>
  );
}
