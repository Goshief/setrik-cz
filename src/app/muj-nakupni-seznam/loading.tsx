import styles from "../nabidkova-karta/ShoppingListClient.module.css";

/**
 * First streamed HTML for this route. Keep the P05 smoke landmark here so a
 * slow catalog refresh cannot replace the document with Cloudflare 1102.
 */
export default function MujNakupniSeznamLoading() {
  return (
    <div className={styles.page} role="status" aria-live="polite" aria-busy="true">
      <h1 className={styles.heroTitle}>Můj nákupní seznam</h1>
      <p className={styles.shortIntro}>
        Načítám nákupní seznam. U každé konkrétní položky můžete nastavit
        bezpečná pravidla alternativ.
      </p>
    </div>
  );
}
