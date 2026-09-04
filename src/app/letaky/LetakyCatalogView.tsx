"use client";

import type { ActiveLeaflet } from "@/lib/activeLeaflet";
import { LetakyRetailerFilter } from "./LetakyRetailerFilter";
import {
  filterCatalogLeafletsByRetailer,
  resolveCatalogRetailerSelection,
  selectValidCatalogLeaflets,
  uniqueCatalogRetailers,
} from "./letakyCatalogFilter";
import { LetakyCatalogGrid, LetakyCatalogHero, LetakyEmptyState } from "./LetakyPageStates";
import styles from "./page.module.css";

export function LetakyCatalogView({
  leaflets,
  selectedRetailer = null,
  onSelectRetailer,
  todayYmd,
}: {
  leaflets: readonly ActiveLeaflet[];
  selectedRetailer?: string | null;
  onSelectRetailer: (retailerId: string | null) => void;
  todayYmd: string;
}) {
  const validLeaflets = selectValidCatalogLeaflets(leaflets, todayYmd);
  const retailers = uniqueCatalogRetailers(validLeaflets);
  const effectiveRetailer = resolveCatalogRetailerSelection(retailers, selectedRetailer);
  const visibleLeaflets = filterCatalogLeafletsByRetailer(validLeaflets, effectiveRetailer);

  return (
    <div className={styles.page} data-testid="letaky-catalog-page">
      <LetakyCatalogHero />
      {validLeaflets.length === 0 ? (
        <LetakyEmptyState />
      ) : (
        <>
          <LetakyRetailerFilter
            retailers={retailers}
            selectedRetailer={effectiveRetailer}
            onSelect={onSelectRetailer}
          />
          {visibleLeaflets.length === 0 ? (
            <section className={styles.empty} data-testid="letaky-filter-empty-state">
              <h2>Žádný aktuální leták pro vybraný obchod</h2>
              <p>Zvolte jiný obchod, nebo se vraťte na všechny aktuální letáky.</p>
            </section>
          ) : (
            <LetakyCatalogGrid leaflets={visibleLeaflets} />
          )}
        </>
      )}
      <p className={styles.notice}>
        Platnost se bere z leaflet_documents. Nový dokument se objeví bez nového nasazení webu.
      </p>
    </div>
  );
}
