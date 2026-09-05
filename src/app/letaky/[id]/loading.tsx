import styles from "./page.module.css";

export default function Loading() {
  return (
    <main
      className={styles.loading}
      role="status"
      aria-live="polite"
      data-testid="leaflet-detail-loading-state"
    >
      <h1>Načítáme leták</h1>
      <p>Připravujeme dokument a jeho platnost.</p>
    </main>
  );
}
