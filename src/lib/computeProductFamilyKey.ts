/**
 * Rodina produktu z kanonických hodnot (ne z ořezávání jednotek v názvu).
 *
 * brand_canonical | normalized_name_canonical
 */
export function computeProductFamilyKey(
  brandCanonical: string | null,
  normalizedNameCanonical: string | null,
): string | null {
  if (normalizedNameCanonical == null) return null;

  const b = brandCanonical ?? "";
  return `${b}|${normalizedNameCanonical}`;
}

export type ProductFamilyAudit = {
  brandCanonical: string | null;
  familyNameStem: string | null;
  sourceNormalizedName: string | null;
  reason: string;
};

/** Rozšířený výsledek pro administrační audit při zachování původního klíče. */
export function computeProductFamilyDerivation(
  brandCanonical: string | null,
  normalizedNameCanonical: string | null,
): { key: string | null; audit: ProductFamilyAudit } {
  const key = computeProductFamilyKey(brandCanonical, normalizedNameCanonical);
  return {
    key,
    audit: {
      brandCanonical,
      familyNameStem: normalizedNameCanonical,
      sourceNormalizedName: normalizedNameCanonical,
      reason: key
        ? "product family uses the target application's canonical brand and name"
        : "product family could not be derived because normalized_name_canonical is missing",
    },
  };
}
