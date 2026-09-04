import Link from "next/link";
import styles from "./page.module.css";

export function AkceLoadingState() {
  return (
    <div className={styles.page}>
      <header className={styles.hero}>
        <p className={styles.eyebrow}>Aktuální veřejná data</p>
        <h1>Všechny aktivní nabídky</h1>
        <p>Načítáme nabídky. Připravujeme aktuální akce a filtry.</p>
      </header>
      <section
        className={styles.loading}
        role="status"
        aria-live="polite"
        data-testid="akce-loading-state"
      >
        <h2>Načítáme nabídky</h2>
        <p>Chvíli strpení, připravujeme aktuální akce.</p>
      </section>
    </div>
  );
}

export function AkceErrorState() {
  return (
    <div className={styles.page}>
      <section
        className={styles.error}
        role="alert"
        data-testid="akce-error-state"
      >
        <h1>Nabídky se nepodařilo načíst</h1>
        <p>Zkuste stránku načíst znovu. Chyba není prezentována jako prázdný seznam.</p>
        <Link href="/akce">Zkusit znovu</Link>
      </section>
    </div>
  );
}

export function AkceEmptyState() {
  return (
    <section className={styles.empty} data-testid="akce-empty-state">
      <h2>Žádné odpovídající nabídky</h2>
      <p>Zkuste upravit hledaný výraz nebo některý z filtrů.</p>
      <Link href="/akce">Zobrazit všechny aktivní nabídky</Link>
    </section>
  );
}
