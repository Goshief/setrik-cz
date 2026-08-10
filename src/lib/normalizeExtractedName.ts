/**
 * Normalizace názvu produktu pro vyhledávání / párování.
 * Pokud extracted_name chybí → null.
 */
export function normalizeExtractedName(
  extractedName: string | null | undefined,
): string | null {
  if (extractedName == null) return null;

  let s = String(extractedName).trim();
  if (s === "") return null;

  s = s.toLowerCase();
  // Odstranění diakritiky (Unicode NFD + odstranění combining marks)
  s = s.normalize("NFD").replace(/\p{M}/gu, "");
  // Pomlčky → mezera (viz příklady: "Coca-Cola", "Jogurt-bílý")
  s = s.replace(/-/g, " ");
  // Tečky pryč
  s = s.replace(/\./g, "");
  // Více mezer → jedna
  s = s.replace(/\s+/g, " ").trim();

  return s === "" ? null : s;
}
