"use client";

import { useRouter } from "next/navigation";
import { useRef } from "react";
import type { FeedSortMode } from "@/lib/feedSort";
import { buildHledaniHref } from "@/lib/hledaniUrl";
import type { HledaniCardFilter, HledaniTimingFilter } from "@/lib/hledaniUrl";
import { HLEDANI_PAGE, HOME_SEARCH } from "./homeCopy";
import pageStyles from "./page.module.css";
import styles from "./hledaniPage.module.css";
import { SearchAutocompleteInput } from "@/components/SearchAutocompleteInput";

type Props = {
  defaultQuery: string;
  sort: FeedSortMode;
  cardFilter: HledaniCardFilter;
  timingFilter: HledaniTimingFilter;
};

export function HledaniSearchBar({
  defaultQuery,
  sort,
  cardFilter,
  timingFilter,
}: Props) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const q = defaultQuery.trim();

  return (
    <div className={styles.searchWrap}>
      <form
        method="get"
        action="/hledani"
        className={styles.searchForm}
        role="search"
      >
        <input type="hidden" name="sort" value={sort} />
        {cardFilter ? <input type="hidden" name="card" value={cardFilter} /> : null}
        {timingFilter ? (
          <input type="hidden" name="timing" value={timingFilter} />
        ) : null}
        <label className={pageStyles.srOnly} htmlFor="hledani-q">
          Hledat v nabídkách
        </label>
        <SearchAutocompleteInput
          inputRef={inputRef}
          id="hledani-q"
          name="q"
          defaultValue={defaultQuery}
          placeholder={HOME_SEARCH.placeholder}
          className={styles.searchInput}
        />
        {q ? (
          <button
            type="button"
            className={styles.searchClear}
            onClick={() => {
              router.push(
                buildHledaniHref({
                  q: "",
                  sort,
                  card: cardFilter,
                  timing: timingFilter,
                }),
              );
              inputRef.current?.focus();
            }}
            aria-label="Vymazat hledání"
          >
            ×
          </button>
        ) : null}
        <span
          className={styles.searchMic}
          title={HLEDANI_PAGE.micHint}
          aria-hidden="true"
        >
          🎤
        </span>
      </form>
      <p className={styles.searchHint}>
        <strong>{HLEDANI_PAGE.resultsFor}:</strong> „{q || "—"}“
      </p>
    </div>
  );
}
