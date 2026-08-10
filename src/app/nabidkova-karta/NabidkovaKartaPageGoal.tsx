import { NABIDKOVA_KARTA_PAGE } from "../homeCopy";
import styles from "./ShoppingListClient.module.css";

/**
 * 4. A — cíl stránky Nabídková karta (rozhodovací panel, ne košík).
 */
export function NabidkovaKartaPageGoal() {
  const g = NABIDKOVA_KARTA_PAGE.goal;
  return (
    <section
      className={styles.goalPanel}
      aria-labelledby="nakupni-nabidkova-goal-title"
    >
      <h2 id="nakupni-nabidkova-goal-title" className={styles.goalTitle}>
        {g.sectionTitle}
      </h2>
      <p className={styles.goalIntro}>{g.intro}</p>
      <ul className={styles.goalFeelings}>
        {g.feelings.map((line) => (
          <li key={line} className={styles.goalFeelingItem}>
            👉 {line}
          </li>
        ))}
      </ul>
      <p className={styles.goalNotIntro}>{g.notIntro}</p>
      <ul className={styles.goalNotList}>
        {g.notList.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
      <p className={styles.goalIs}>
        <span className={styles.goalIsLead}>{g.isLead}</span>{" "}
        <span>{g.isLine}</span>
      </p>
    </section>
  );
}
