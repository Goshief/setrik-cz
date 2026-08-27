/**
 * Řádky z Playwright / interních commitů nesmí být ve veřejném Hledání a feedu Šetříku.
 * (Stejná DB jako Letáky Admin → E2E zapisuje do offers_raw.)
 */

const NOTES_MARKERS = ["e2e-dashboard-integrity", "setrik_internal_test"] as const;

/** Název typu „E2E-A …“, „E2E karanténa …“ z automatizovaných testů. */
const E2E_NAME = /^E2E\b/i;

/**
 * Produkční E2E seedy historicky používaly store_id jako `test-store-*`
 * nebo `e2e-*`. Samotný název produktu přitom může být úplně běžný
 * (např. „Nutella“), takže veřejný filtr musí kontrolovat i původ obchodu.
 */
const INTERNAL_STORE_ID = /^(?:test-store(?:[-_]|$)|e2e(?:[-_]|$))/i;

export function isInternalTestName(name: string): boolean {
  const normalized = name.trim();
  if (E2E_NAME.test(normalized)) return true;
  const lower = normalized.toLowerCase();
  return NOTES_MARKERS.some((marker) => lower.includes(marker));
}

export function isInternalTestStoreId(storeId: unknown): boolean {
  const normalized = String(storeId ?? "").trim();
  return normalized !== "" && INTERNAL_STORE_ID.test(normalized);
}

export function isOfferHiddenFromPublicSearch(row: Record<string, unknown>): boolean {
  const notes = String(row.notes ?? "").toLowerCase();
  for (const m of NOTES_MARKERS) {
    if (notes.includes(m)) return true;
  }

  if (isInternalTestStoreId(row.store_id)) return true;

  const name = String(row.extracted_name ?? "").trim();
  if (name && E2E_NAME.test(name)) return true;
  return false;
}

export function filterOffersForPublicSearch<T extends Record<string, unknown>>(rows: T[]): T[] {
  return rows.filter((r) => !isOfferHiddenFromPublicSearch(r));
}
