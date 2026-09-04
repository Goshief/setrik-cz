/**
 * Interní / E2E řádky nesmí být dostupné přes žádnou veřejnou read cestu.
 * (Stejná DB jako Letáky Admin → E2E může zapisovat do produkčních tabulek.)
 */

const NOTES_MARKERS = ["e2e-dashboard-integrity", "setrik_internal_test"] as const;

/** Název typu „E2E-A …“, „E2E karanténa …“ z automatizovaných testů. */
const E2E_NAME = /^E2E\b/i;

/**
 * Produkční E2E seedy historicky používaly store_id jako `test-store-*`
 * nebo `e2e-*`. Samotný název produktu přitom může být úplně běžný
 * (např. „Nutella“), takže veřejný guard musí kontrolovat i původ obchodu.
 */
const INTERNAL_STORE_ID = /^(?:test-store(?:[-_]|$)|e2e(?:[-_]|$))/i;

export function isInternalTestName(name: string): boolean {
  const normalized = name.trim();
  if (E2E_NAME.test(normalized)) return true;
  const lower = normalized.toLowerCase();
  return NOTES_MARKERS.some((marker) => lower.includes(marker));
}

function slugifyStoreId(storeId: string): string {
  return storeId
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function isInternalTestStoreId(storeId: unknown): boolean {
  const normalized = String(storeId ?? "").trim();
  if (normalized === "") return false;
  if (INTERNAL_STORE_ID.test(normalized)) return true;
  const slug = slugifyStoreId(normalized);
  return slug !== "" && INTERNAL_STORE_ID.test(slug);
}

/**
 * Jediný autoritativní aplikační invariant pro veřejné čtení nabídky.
 * Každá veřejná route/API, která čte offer row, má rozhodovat přes tuto funkci
 * nebo přes `filterPublicOffers` níže.
 */
export function isInternalTestOffer(row: Record<string, unknown>): boolean {
  const notes = String(row.notes ?? "").toLowerCase();
  for (const marker of NOTES_MARKERS) {
    if (notes.includes(marker)) return true;
  }

  if (isInternalTestStoreId(row.store_id)) return true;

  const name = String(row.extracted_name ?? "").trim();
  return name !== "" && E2E_NAME.test(name);
}

export function filterPublicOffers<T extends Record<string, unknown>>(rows: T[]): T[] {
  return rows.filter((row) => !isInternalTestOffer(row));
}

/** @deprecated Použij `isInternalTestOffer`; alias ponechán kvůli starším call-siteům. */
export function isOfferHiddenFromPublicSearch(row: Record<string, unknown>): boolean {
  return isInternalTestOffer(row);
}

/** @deprecated Použij `filterPublicOffers`; alias ponechán kvůli starším call-siteům. */
export function filterOffersForPublicSearch<T extends Record<string, unknown>>(rows: T[]): T[] {
  return filterPublicOffers(rows);
}
