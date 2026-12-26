"use client";

import { completeBeansTask } from "@/lib/completeBeansTask";
import Link from "next/link";
import { Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { HomeOfferCarousel } from "@/app/HomeOfferCarousel";
import {
  AKCE_OFFERS_API_PATH,
  akceFiltersFromQueryString,
  akceUserQueryString,
  isAkceOffersApiResponse,
  isDefaultAkceFilters,
  parsePreparedCatalog,
  resolveAkceCatalogViewState,
  type AkceOffersApiResponse,
} from "@/lib/akceOffersLive";
import type { AkceOffersPageResult } from "@/lib/akceOffersPage";
import { buildAkceHref } from "@/lib/akceOffersQuery";
import type { ProductCardData } from "@/components/prehled/types";
import { AkceSearchCombobox } from "./AkceSearchCombobox";
import { AkceEmptyState } from "./AkcePageStates";
import styles from "./page.module.css";

type FetchStatus = "pending" | "ok" | "error";

type Props = {
  initialResult: AkceOffersPageResult | null;
  initialProductCardsByOfferId: Record<string, ProductCardData>;
};

function offerWord(count: number): string {
  if (count === 1) return "nabídka";
  if (count >= 2 && count <= 4) return "nabídky";
  return "nabídek";
}

function promoLabel(value: string): string {
  if (value === "loyalty_card") return "Zákaznická karta";
  if (value === "sale_price") return "Akční cena";
  if (value === "flyer") return "Leták";
  if (value === "standard_offer") return "Běžná nabídka";
  return value;
}

function pageNumbers(current: number, total: number): number[] {
  const start = Math.max(1, Math.min(current - 2, total - 4));
  const end = Math.min(total, start + 4);
  return Array.from(
    { length: Math.max(0, end - start + 1) },
    (_, i) => start + i,
  );
}

function AkceQuerySync({
  onQueryString,
}: {
  onQueryString: (queryString: string) => void;
}) {
  const searchParams = useSearchParams();
  useEffect(() => {
    onQueryString(akceUserQueryString(searchParams.toString()));
  }, [onQueryString, searchParams]);
  return null;
}

export function AkceCatalogLive({
  initialResult,
  initialProductCardsByOfferId,
}: Props) {
  const [fetchStatus, setFetchStatus] = useState<FetchStatus>("pending");
  const [fetched, setFetched] = useState<AkceOffersApiResponse | null>(null);
  const [queryString, setQueryString] = useState("");

  useEffect(() => {
    if (!queryString && !window.location.search) {
      const prepared = parsePreparedCatalog(document.getElementById("akce-prepared")?.textContent);
      if (prepared) {
        setFetched(prepared);
        setFetchStatus("ok");
        return;
      }
    }
    const controller = new AbortController();
    let cancelled = false;
    const path = queryString
      ? `${AKCE_OFFERS_API_PATH}?${queryString}`
      : AKCE_OFFERS_API_PATH;

    let retry: ReturnType<typeof setTimeout> | undefined;
    async function loadLiveCatalog(retrying = false, keepPartial = false) {
      if (!retrying) setFetchStatus("pending");
      try {
        const response = await fetch(path, {
          signal: controller.signal,
          cache: "no-store",
        });
        const payload: unknown = await response.json().catch(() => null);
        if (cancelled) return;
        if (response.status === 503 && !retrying) {
          retry = setTimeout(() => void loadLiveCatalog(true), 1200);
          return;
        }
        const partial = response.headers?.get?.("X-Akce-Partial") === "1";
        if (keepPartial && (partial || !response.ok)) return;
        if (!isAkceOffersApiResponse(payload)) {
          throw new Error(
            response.ok
              ? "akce_offers_invalid_payload"
              : `akce_offers_http_${response.status}`,
          );
        }
        if (!keepPartial && response.ok && new URLSearchParams(queryString).get("q")?.trim()) void completeBeansTask("search");
        if (partial && !retrying) {
          retry = setTimeout(() => void loadLiveCatalog(true, true), 1200);
        }
        setFetched(payload);
        setFetchStatus("ok");
      } catch (error) {
        if (keepPartial || cancelled || controller.signal.aborted) return;
        void error;
        setFetchStatus("error");
      }
    }

    void loadLiveCatalog();
    return () => {
      cancelled = true;
      clearTimeout(retry);
      controller.abort();
    };
  }, [queryString]);

  useEffect(() => {
    if (location.hash !== "#mereni" || !fetched?.result || queryString) return;
    const frame = requestAnimationFrame(() => {
      const nav = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
      if (!nav) return;
      const label = document.createElement("output");
      const server = nav.serverTiming?.find(item => item.name === "verifiedPage");
      label.id = "akce-timing";
      label.textContent = [
        "První bajt " + Math.round(nav.responseStart) + " ms",
        "Stránka s ověřením " + (server ? Math.round(server.duration) + " ms" : "bez údaje"),
        "Nabídky " + Math.round(performance.now()) + " ms",
        document.getElementById("akce-prepared") ? "vložený katalog" : "samostatný dotaz",
      ].join(" · ");
      document.body.prepend(label);
    });
    return () => {
      cancelAnimationFrame(frame);
      document.getElementById("akce-timing")?.remove();
    };
  }, [fetched, queryString]);

  const filters = useMemo(
    () => akceFiltersFromQueryString(queryString),
    [queryString],
  );
  const hasUserFilters = !isDefaultAkceFilters(filters);
  const view = resolveAkceCatalogViewState({
    initialResult,
    initialProductCardsByOfferId,
    fetchStatus,
    fetched,
    hasUserFilters,
  });
  const result = view.result ?? initialResult;
  const currentQueryString = queryString;

  if (!result) {
    return (
      <>
        <Suspense fallback={null}>
          <AkceQuerySync onQueryString={setQueryString} />
        </Suspense>
        {view.unavailable ? (
          <section
            className={styles.error}
            role="alert"
            data-testid="akce-error-state"
          >
            <h2>Nabídky se nepodařilo načíst</h2>
            <p>Zkuste stránku načíst znovu. Chyba není prezentována jako prázdný seznam.</p>
            <Link prefetch={false} href="/akce">Zkusit znovu</Link>
          </section>
        ) : (
          <section
            className={styles.loading}
            role="status"
            aria-live="polite"
            data-testid="akce-loading-state"
          >
            <h2>Načítáme nabídky</h2>
            <p>Připravujeme aktuální akce a filtry.</p>
          </section>
        )}
      </>
    );
  }

  return (
    <>
      <Suspense fallback={null}>
        <AkceQuerySync onQueryString={setQueryString} />
      </Suspense>
      <form
        key={buildAkceHref(filters, 1)}
        className={styles.filters}
        method="get"
        action="/akce"
      >
        <div className={styles.searchField}>
          <label htmlFor="akce-search">
            <span>Hledat nabídku</span>
          </label>
          <AkceSearchCombobox
            id="akce-search"
            defaultValue={filters.q}
            placeholder="Například máslo nebo Albert"
            options={result.searchSuggestions}
            currentQueryString={currentQueryString}
          />
        </div>

        <label>
          <span>Obchod</span>
          <select name="store" defaultValue={filters.store}>
            <option value="">Všechny obchody</option>
            {result.facets.stores.map((option) => (
              <option value={option.value} key={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>

        <label>
          <span>Kategorie</span>
          <select name="category" defaultValue={filters.category}>
            <option value="">Všechny kategorie</option>
            {result.facets.categories.map((category) => (
              <option value={category.value} key={category.value}>
                {category.label}
              </option>
            ))}
          </select>
        </label>

        <label>
          <span>Platnost</span>
          <select name="validity" defaultValue={filters.validity}>
            <option value="">Aktuální i nadcházející</option>
            <option value="active">Aktivní nyní</option>
            <option value="future">Nadcházející</option>
            <option value="ends_today">Končí dnes</option>
            <option value="ends_soon">Končí do 7 dnů</option>
          </select>
        </label>

        <label>
          <span>Promo typ</span>
          <select name="promo" defaultValue={filters.promo}>
            <option value="">Všechny promo typy</option>
            {result.facets.promos.map((promo) => (
              <option value={promo} key={promo}>
                {promoLabel(promo)}
              </option>
            ))}
          </select>
        </label>

        <label>
          <span>Řazení</span>
          <select name="sort" defaultValue={filters.sort}>
            <option value="recommended">Doporučené</option>
            <option value="savings_desc">Největší doložená úspora</option>
            <option value="price_asc">Nejnižší cena</option>
            <option value="unit_price_asc">Nejnižší jednotková cena</option>
            <option value="valid_to_asc">Končí nejdříve</option>
            <option value="store_asc">Obchod A–Z</option>
          </select>
        </label>

        <fieldset className={styles.priceRange}>
          <legend>Cenové rozpětí</legend>
          <label>
            <span>Od Kč</span>
            <input
              type="number"
              min="0"
              step="1"
              name="min"
              defaultValue={filters.minPrice ?? ""}
            />
          </label>
          <label>
            <span>Do Kč</span>
            <input
              type="number"
              min="0"
              step="1"
              name="max"
              defaultValue={filters.maxPrice ?? ""}
            />
          </label>
        </fieldset>

        <label className={styles.checkField}>
          <input
            type="checkbox"
            name="loyalty"
            value="1"
            defaultChecked={filters.loyaltyOnly}
          />
          <span>Pouze klubové nabídky</span>
        </label>

        <div className={styles.filterActions}>
          <button type="submit">Použít filtry</button>
          <Link prefetch={false} href="/akce">Vymazat</Link>
        </div>
      </form>

      {view.phase === "loading" ? (
        <section
          className={styles.loading}
          role="status"
          aria-live="polite"
          data-testid="akce-loading-state"
        >
          <h2>Načítáme nabídky</h2>
          <p>Připravujeme aktuální akce a filtry.</p>
        </section>
      ) : view.unavailable ? (
        <section
          className={styles.error}
          role="alert"
          data-testid="akce-error-state"
        >
          <h2>Nabídky se nepodařilo načíst</h2>
          <p>Zkuste stránku načíst znovu. Chyba není prezentována jako prázdný seznam.</p>
          <Link prefetch={false} href="/akce">Zkusit znovu</Link>
        </section>
      ) : (
        <>
          <div className={styles.resultsHeader}>
            <p role="status">
              Celkem <strong>{result.total}</strong>{" "}
              {offerWord(result.total)} v tomto výběru
            </p>
            {result.total > 0 ? (
              <p>
                Stránka {result.page} z {result.totalPages}
              </p>
            ) : null}
          </div>

          {result.offers.length > 0 ? (
            <section aria-labelledby="akce-results-title">
              <h2 id="akce-results-title" className={styles.visuallyHidden}>
                Výsledky nabídek
              </h2>
              <HomeOfferCarousel
                offers={result.offers}
                statusDateYmd={result.statusDateYmd}
                productCardsByOfferId={view.productCardsByOfferId}
                maxCards={result.pageSize}
                showWatchlist
                ariaLabel="Aktivní nabídky"
              />
            </section>
          ) : (
            <AkceEmptyState />
          )}

          {result.totalPages > 1 ? (
            <nav className={styles.pagination} aria-label="Stránkování nabídek">
              {result.page > 1 ? (
                <Link prefetch={false} href={buildAkceHref(filters, result.page - 1)}>Předchozí</Link>
              ) : (
                <span aria-disabled="true">Předchozí</span>
              )}
              <div>
                {pageNumbers(result.page, result.totalPages).map((page) => (
                  <Link prefetch={false}
                    href={buildAkceHref(filters, page)}
                    aria-current={page === result.page ? "page" : undefined}
                    key={page}
                  >
                    {page}
                  </Link>
                ))}
              </div>
              {result.page < result.totalPages ? (
                <Link prefetch={false} href={buildAkceHref(filters, result.page + 1)}>Další</Link>
              ) : (
                <span aria-disabled="true">Další</span>
              )}
            </nav>
          ) : null}
        </>
      )}
    </>
  );
}
