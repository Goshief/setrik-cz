import { HOME_SEARCH_PAGE_HEADER } from "./homeCopy";
import styles from "./page.module.css";

type Props = {
  /** Zobrazení dotazu (např. z `formatQueryForSeoDisplay`) */
  queryDisplay: string;
};

/**
 * Hlavička „co hledám“ — jen při neprázdném fulltextu (/hledani?q=).
 */
export function SearchResultsHeader({ queryDisplay }: Props) {
  return (
    <header className={styles.searchPageHeader}>
      <h1 className={styles.searchPageH1}>
        {HOME_SEARCH_PAGE_HEADER.h1Prefix}{" "}
        <span className={styles.searchPageQuery}>„{queryDisplay}“</span>
      </h1>
      <p className={styles.searchPageSub}>{HOME_SEARCH_PAGE_HEADER.sub}</p>
      <p className={styles.searchPageMicro} role="note">
        {HOME_SEARCH_PAGE_HEADER.microDisclaimer}
      </p>
    </header>
  );
}
