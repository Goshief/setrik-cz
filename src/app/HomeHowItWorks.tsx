import { HOME_EDUKACE } from "./homeCopy";
import styles from "./page.module.css";

export function HomeHowItWorks() {
  return (
    <section className={styles.howItWorks} aria-labelledby="how-it-works-title">
      <h2 id="how-it-works-title" className={styles.howItWorksTitle}>
        {HOME_EDUKACE.title}
      </h2>
      <p className={styles.howItWorksText}>{HOME_EDUKACE.p1}</p>
      <p className={styles.howItWorksText}>{HOME_EDUKACE.p2}</p>
    </section>
  );
}
