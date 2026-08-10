/**
 * Zobrazení obchodu v UI — v datech je často jen `store_id` (slug).
 * Úplná pravda by byla JOIN na tabulku `stores` (až bude); zatím mapa známých řetězců.
 */
const KNOWN: Record<string, string> = {
  albert: "Albert",
  billa: "Billa",
  dm: "dm drogerie",
  globus: "Globus",
  kaufland: "Kaufland",
  lidl: "Lidl",
  makro: "Makro",
  penny: "PENNY",
  rohlik: "Rohlík",
  tesco: "Tesco",
  "tesco-express": "Tesco Express",
  coop: "COOP",
  jednota: "Jednota COOP",
  kosik: "Košík.cz",
  itesco: "Tesco Online",
};

function titleCaseFallback(raw: string): string {
  const t = raw.trim();
  if (!t) return "–";
  return t
    .split(/[\s_-]+/)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(" ");
}

/**
 * Vrátí krátký název pro badge / kartu. Původní `store_id` lze zobrazit v `title`.
 */
export function formatStoreDisplayName(
  storeId: string | number | null | undefined,
): string {
  if (storeId == null || String(storeId).trim() === "") return "–";
  const key = String(storeId).trim().toLowerCase();
  if (KNOWN[key]) return KNOWN[key];
  return titleCaseFallback(String(storeId));
}
