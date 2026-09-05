"use client";

import type { CatalogRetailer } from "./letakyCatalogFilter";
import styles from "./page.module.css";

export function LetakyRetailerFilter({
  retailers,
  selectedRetailer,
  onSelect,
}: {
  retailers: readonly CatalogRetailer[];
  selectedRetailer: string | null;
  onSelect: (retailerId: string | null) => void;
}) {
  if (retailers.length === 0) return null;

  return (
    <div
      className={styles.filter}
      role="toolbar"
      aria-label="Filtr obchodů s aktuálním letákem"
      data-testid="letaky-retailer-filter"
    >
      <button
        type="button"
        className={`${styles.chip} ${selectedRetailer == null ? styles.chipActive : ""}`}
        aria-pressed={selectedRetailer == null}
        data-testid="letaky-retailer-chip"
        data-retailer=""
        onClick={() => onSelect(null)}
      >
        Všechny
      </button>
      {retailers.map((retailer) => {
        const active = selectedRetailer === retailer.id;
        return (
          <button
            key={retailer.id}
            type="button"
            className={`${styles.chip} ${active ? styles.chipActive : ""}`}
            aria-pressed={active}
            data-testid="letaky-retailer-chip"
            data-retailer={retailer.id}
            onClick={() => onSelect(retailer.id)}
          >
            {retailer.name}
          </button>
        );
      })}
    </div>
  );
}
