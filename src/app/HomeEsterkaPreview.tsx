import Link from "next/link";
import { HOME_ESTERKA_PREVIEW } from "./homeCopy";
import styles from "./page.module.css";

/**
 * Esterka — náhled + Premium (domovská stránka).
 */
export function HomeEsterkaPreview() {
  return (
    <section
      id="home-esterka-preview"
      className={styles.esterkaPreview}
      aria-labelledby="esterka-preview-title"
    >
      <h2 id="esterka-preview-title" className={styles.esterkaPreviewTitle}>
        {HOME_ESTERKA_PREVIEW.title}
      </h2>
      <p className={styles.esterkaPreviewFree}>{HOME_ESTERKA_PREVIEW.quote}</p>
      <Link href="/zrnka" className={styles.esterkaPreviewLock}>
        <span aria-hidden="true">🔒</span> {HOME_ESTERKA_PREVIEW.lockCta}
      </Link>
      <p className={styles.esterkaPreviewMicro}>{HOME_ESTERKA_PREVIEW.micro}</p>
    </section>
  );
}
