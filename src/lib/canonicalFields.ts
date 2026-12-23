/**
 * Kanonická vrstva před skládáním klíčů (duplicate / comparable / product_family).
 */

/** Kanonický tvar normalized_name pro klíče (lower, mezery, číslo+jednotka). */
export function canonicalizeNormalizedName(
  value: string | null | undefined,
): string | null {
  if (!value) return null;

  return value
    .toLowerCase()
    .trim()
    .replace(/([0-9])\s*(kg|g|ml|l|ks)\b/gi, "$1 $2")
    .replace(/\s+/g, " ");
}

export function brandCanonical(brand: unknown): string | null {
  if (brand == null || brand === undefined) return null;
  const s = String(brand).trim().toLowerCase();
  return s === "" ? null : s;
}

export function categoryCanonical(category: unknown): string | null {
  if (category == null || category === undefined) return null;
  const s = String(category).trim().toLowerCase();
  if (!s || s === "nezařazeno") return null;
  const key = s.normalize("NFD").replace(/\p{M}/gu, "").replace(/_/g, " ").replace(/\s+/g, " ");
  const aliases: Record<string, string> = {
    "maso": "maso a uzeniny", "masne vyrobky": "maso a uzeniny",
    "mlecne": "mléčné výrobky", "mlecne vyrobky": "mléčné výrobky",
    "ovoce a zelenina": "ovoce a zelenina", "napoje": "nápoje",
    "mrazene": "mražené", "trvanlive potraviny": "trvanlivé potraviny",
    "cukrovinky": "sladkosti",
  };
  return aliases[key] ?? s;
}

/** Z vypočtené subcategory (např. „Máslo“) – kanonický tvar pro klíče / index. */
export function subcategoryCanonical(subcategory: string | null): string | null {
  if (subcategory == null) return null;
  const s = subcategory.trim().toLowerCase();
  return s === "" ? null : s;
}
