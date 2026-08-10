/**
 * Ochrana UI před zjevně chybným `price_standard` v DB (např. překlep 199.00 místo 19.90).
 * Když je poměr před/cena nepřiměřený, „před slevou“ a % slevy nezobrazujeme.
 */
export function isTrustworthyStandardVsCurrent(
  standard: number,
  current: number,
): boolean {
  if (current <= 0 || !Number.isFinite(standard) || !Number.isFinite(current)) {
    return false;
  }
  if (standard <= current) return true;
  const ratio = standard / current;
  if (ratio >= 10) return false;
  if (ratio >= 8 && standard >= 80) return false;
  return true;
}
