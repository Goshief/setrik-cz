import styles from "./plan-nakupu.module.css";

/**
 * First streamed HTML for this slow force-dynamic route. Keep the smoke
 * landmarks here so curl does not see only the generic app loading spinner.
 */
export default function PlanNakupuLoading() {
  return (
    <div className={styles.page} role="status" aria-live="polite" aria-busy="true">
      <header className={styles.hero}>
        <p className={styles.eyebrow}>Plán nákupu</p>
        <h1>Jak chceš nakoupit?</h1>
        <p className={styles.intro}>
          Načítám Košík podle počtu obchodů a porovnání dostupných nabídek.
        </p>
      </header>
    </div>
  );
}
