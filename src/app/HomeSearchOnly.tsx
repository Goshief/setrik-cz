"use client";

import type { FeedSortMode } from "@/lib/feedSort";
import { FEED_SORT_OPTIONS, HOME_LANDING, HOME_SEARCH } from "./homeCopy";
import landing from "./homeLanding.module.css";
import styles from "./page.module.css";
import { SearchAutocompleteInput } from "@/components/SearchAutocompleteInput";

type Props = {
  defaultSearch: string;
  /** Řazení feedu — jen stránka /hledani (GET `sort`). */
  sortControl?: {
    value: FeedSortMode;
  };
  /** Landing = velký pruh s mikrofonem (dekorace). */
  variant?: "default" | "landing";
};

/**
 * Jednoduché vyhledávání (GET /hledani?q=…) — bez kategorií a filtrů na úvodní stránce.
 */
export function HomeSearchOnly({
  defaultSearch,
  sortControl,
  variant = "default",
}: Props) {
  if (variant === "landing") {
    return (
      <section
        className={landing.searchLanding}
        id="home-search-section"
        aria-labelledby="home-search-landing-title"
      >
        <h2 id="home-search-landing-title" className={styles.srOnly}>
          Vyhledávání nabídek
        </h2>
        <form method="get" action="/hledani">
          <div className={landing.searchLandingForm}>
            <label className={styles.srOnly} htmlFor="home-main-search-input">
              Hledejte produkty nebo obchody
            </label>
            <SearchAutocompleteInput
              id="home-main-search-input"
              name="q"
              defaultValue={defaultSearch}
              placeholder={HOME_LANDING.searchPlaceholder}
              className={landing.searchLandingInput}
            />
            <span
              className={landing.searchLandingMic}
              title={HOME_LANDING.searchMicHint}
              aria-hidden="true"
            >
              🎤
            </span>
          </div>
        </form>
        <p className={landing.searchLandingHint}>{HOME_SEARCH.hint}</p>
      </section>
    );
  }

  return (
    <section className={styles.searchSection} aria-labelledby="home-search-title">
      <h2 id="home-search-title" className={styles.searchSectionTitle}>
        Vyhledávání
      </h2>
      <form method="get" action="/hledani">
        <div className={styles.searchOnlyForm}>
          <label className={styles.srOnly} htmlFor="home-main-search">
            Hledejte položku v nabídkách
          </label>
          <SearchAutocompleteInput
            id="home-main-search"
            name="q"
            defaultValue={defaultSearch}
            placeholder={HOME_SEARCH.placeholder}
            className={styles.searchOnlyInput}
          />
          <button type="submit" className={styles.searchOnlySubmit}>
            Hledat
          </button>
        </div>
        {sortControl ? (
          <div className={styles.searchSortRow}>
            <label className={styles.searchSortLabel} htmlFor="feed-sort-select">
              <span className={styles.searchSortLabelText}>Řazení</span>
              <select
                id="feed-sort-select"
                name="sort"
                className={styles.searchSortSelect}
                defaultValue={sortControl.value}
                onChange={(e) => e.currentTarget.form?.requestSubmit()}
              >
                {FEED_SORT_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </label>
            <p className={styles.searchSortHint}>
              Výchozí: kde je největší orientační rozdíl ceny v datech.
            </p>
          </div>
        ) : null}
      </form>
      <p className={styles.searchOnlyHint}>{HOME_SEARCH.hint}</p>
    </section>
  );
}
