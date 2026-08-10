import Link from "next/link";
import { HLEDANI_PAGE } from "./homeCopy";
import styles from "./hledaniPage.module.css";

export function HledaniPremiumUpsell() {
  return (
    <section
      className={styles.premiumBlock}
      aria-labelledby="hledani-premium-title"
    >
      <div className={styles.premiumInner}>
        <div className={styles.premiumEsterka} aria-hidden="true">
          👩‍💼
        </div>
        <div>
          <h2 id="hledani-premium-title" className={styles.premiumTitle}>
            {HLEDANI_PAGE.premiumTitle}
          </h2>
          <ul className={styles.premiumList}>
            {HLEDANI_PAGE.premiumBullets.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </div>
        <Link href="/zrnka" className={styles.premiumCta}>
          {HLEDANI_PAGE.premiumCta}
        </Link>
      </div>
    </section>
  );
}
