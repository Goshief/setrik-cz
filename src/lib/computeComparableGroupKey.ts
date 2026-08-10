/**
 * Skupina pro srovnání: kanonický název + jednotka základu.
 *
 * normalized_name_canonical | unit_base
 */
export function computeComparableGroupKey(
  normalizedNameCanonical: string | null,
  unitBase: string | null,
): string | null {
  if (normalizedNameCanonical == null) return null;

  const ub =
    unitBase == null || unitBase === undefined ? "" : String(unitBase).trim();

  return `${normalizedNameCanonical}|${ub}`;
}
