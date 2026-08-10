/**
 * Normalize Czech retail queries for matching (diacritics-insensitive, collapsed whitespace).
 */
export function normalizeSearchQuery(raw: string): string {
  const trimmed = raw.trim().toLowerCase();
  const stripped = trimmed.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  return stripped.replace(/\s+/g, " ").trim();
}
