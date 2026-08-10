/**
 * Vyhledávání nabídek na homepage (PostgREST ilike / or).
 * Z inputu odstraníme znaky `%` `_` `\` které by měnily význam LIKE.
 */
export function sanitizeOfferSearchInput(raw: string): string {
  return raw
    .trim()
    .replace(/[%_\\]/g, "")
    .replace(/[,]/g, " ")
    .replace(/"/g, "")
    .replace(/\s+/g, " ")
    .trim();
}
