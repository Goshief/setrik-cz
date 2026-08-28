import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { HomeOfferCarousel } from "@/app/HomeOfferCarousel";
import {
  buildAkceHref,
  loadAkceOffersPage,
  parseAkceSort,
  type AkceFilters,
  type AkceValidity,
} from "@/lib/akceOffersPage";
import { firstQueryValue } from "@/lib/firstQueryValue";
import { mapOfferRowToProductCard } from "@/lib/mapOfferToProductCard";
import { offerCardMapKey } from "@/lib/offerId";
import type { ProductCardData } from "@/components/prehled/types";
import { AkceSearchCombobox } from "./AkceSearchCombobox";
import { AkceEmptyState } from "./AkcePageStates";
import { SearchPageTracker } from "@/components/analytics/SearchPageTracker";
import { TrackedAkceFiltersForm } from "@/components/analytics/TrackedAkceFiltersForm";
import { TrackedLink } from "@/components/analytics/TrackedLink";
import styles from "./page.module.css";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: { absolute: "Aktivní akce a nabídky | Šetřík" },
  description:
    "Přehled aktivních veřejných letákových nabídek s vyhledáváním, filtry a bezpečným cenovým srovnáním.",
  alternates: { canonical: "/akce" },
  openGraph: {
    type: "website",
    locale: "cs_CZ",
    url: "/akce",
    title: "Aktivní akce a nabídky | Šetřík",
    description:
      "Přehled aktivních veřejných letákových nabídek s vyhledáváním a filtry.",
  },
};

type SearchParams = Record<string, string | string[] | undefined>;

type PageProps = {
  searchParams?: Promise<SearchParams>;
};

function parseNonNegativePrice(value: string): number | null {
  if (!value.trim()) return null;
  const parsed = Number(value.trim().replace(",", "."));
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
}

function parsePositivePage(value: string): number {
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : 1;
}

function parseValidity(value: string): AkceValidity {
  return value === "ends_today" || value === "ends_soon" ? value : "";
}

function parseFilters(params: SearchParams): AkceFilters {
  const legacySort = firstQueryValue(params.sort);
  return {
    q: firstQueryValue(params.q).trim(),
    store: firstQueryValue(params.store).trim(),
    category: firstQueryValue(params.category).trim(),
    validity: parseValidity(firstQueryValue(params.validity)),
    promo: firstQueryValue(params.promo).trim(),
    loyaltyOnly: firstQueryValue(params.loyalty) === "1",
    minPrice: parseNonNegativePrice(firstQueryValue(params.min)),
    maxPrice: parseNonNegativePrice(firstQueryValue(params.max)),
    sort: parseAkceSort(legacySort === "date_desc" ? "" : legacySort),
    page: parsePositivePage(firstQueryValue(params.page)),
  };
}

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

function serializeCurrentSearchParams(params: SearchParams): string {
  const output = new URLSearchParams();
  for (const [key, rawValue] of Object.entries(params)) {
    if (Array.isArray(rawValue)) {
      for (const value of rawValue) output.append(key, value);
    } else if (rawValue != null) {
      output.set(key, rawValue);
    }
  }
  return output.toString();
}

function AkceCatalogLoading() {
  return (
    <section
      className={styles.loading}
      role="status"
      aria-live="polite"
      data-testid="akce-loading-state"
    >
      <h2>Načítáme nabídky</h2>
      <p>Připravujeme aktuální akce a filtry.</p>
    </section>
  );
}

async function AkceCatalog({ searchParams }: PageProps) {
  const params = (await searchParams) ?? {};
  const filters = parseFilters(params);
  const currentQueryString = serializeCurrentSearchParams(params);

  let result: Awaited<ReturnType<typeof loadAkceOffersPage>>;
  try {
    result = await loadAkceOffersPage(filters);
  } catch (error) {
    console.error("[akce] active offers load failed", error);
    return (
      <section
        className={styles.error}
        role="alert"
        data-testid="akce-error-state"
      >
        <h2>Nabídky se nepodařilo načíst</h2>
        <p>Zkuste stránku načíst znovu. Chyba není prezentována jako prázdný seznam.</p>
        <Link href="/akce">Zkusit znovu</Link>
      </section>
    );
  }

  const cardsByOfferId: Record<string, ProductCardData> = {};
  for (let index = 0; index < result.offers.length; index++) {
    const offer = result.offers[index]!;
    cardsByOfferId[offerCardMapKey(offer)] = mapOfferRowToProductCard(
      offer,
      index,
      result.statusDateYmd,
    );
  }

  return (
    <>
      <SearchPageTracker
        query={filters.q}
        resultCount={result.total}
        storeId={filters.store || null}
        category={filters.category || null}
        pathname="/akce"
      />
      <TrackedAkceFiltersForm
        formKey={buildAkceHref(filters, 1)}
        className={styles.filters}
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
            <option value="">Aktivní nyní</option>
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
          <TrackedLink href="/akce" eventName="filter_removed" payload={{ scope: "all" }}>
            Vymazat
          </TrackedLink>
        </div>
      </TrackedAkceFiltersForm>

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
            productCardsByOfferId={cardsByOfferId}
            maxCards={result.pageSize}
            ariaLabel="Aktivní nabídky"
          />
        </section>
      ) : (
        <AkceEmptyState />
      )}

      {result.totalPages > 1 ? (
        <nav className={styles.pagination} aria-label="Stránkování nabídek">
          {result.page > 1 ? (
            <TrackedLink
              href={buildAkceHref(filters, result.page - 1)}
              eventName="pagination_clicked"
              payload={{ page: result.page - 1, direction: "prev" }}
            >
              Předchozí
            </TrackedLink>
          ) : (
            <span aria-disabled="true">Předchozí</span>
          )}
          <div>
            {pageNumbers(result.page, result.totalPages).map((page) => (
              <TrackedLink
                href={buildAkceHref(filters, page)}
                eventName="pagination_clicked"
                payload={{ page }}
                aria-current={page === result.page ? "page" : undefined}
                key={page}
              >
                {page}
              </TrackedLink>
            ))}
          </div>
          {result.page < result.totalPages ? (
            <TrackedLink
              href={buildAkceHref(filters, result.page + 1)}
              eventName="pagination_clicked"
              payload={{ page: result.page + 1, direction: "next" }}
            >
              Další
            </TrackedLink>
          ) : (
            <span aria-disabled="true">Další</span>
          )}
        </nav>
      ) : null}
    </>
  );
}

export default function AkcePage({ searchParams }: PageProps) {
  return (
    <div className={styles.page}>
      <header className={styles.hero}>
        <p className={styles.eyebrow}>Aktuální veřejná data</p>
        <h1>Všechny aktivní nabídky</h1>
        <p>
          Vyhledávejte a filtrujte nabídky, které právě procházejí stejnými
          bezpečnostními pravidly jako karty na homepage.
        </p>
      </header>

      <Suspense fallback={<AkceCatalogLoading />}>
        <AkceCatalog searchParams={searchParams} />
      </Suspense>

      <p className={styles.notice}>
        Ceny a dostupnost se mohou lišit podle prodejny. Podrobnosti ověřte v
        nabídce obchodu.
      </p>
    </div>
  );
}
