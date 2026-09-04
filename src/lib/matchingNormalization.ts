export type NormalizedQuantity = {
  value: number;
  unit: "kg" | "l" | "ks";
};

const DIACRITIC_MAP: Record<string, string> = {
  á: "a",
  č: "c",
  ď: "d",
  é: "e",
  ě: "e",
  í: "i",
  ň: "n",
  ó: "o",
  ř: "r",
  š: "s",
  ť: "t",
  ú: "u",
  ů: "u",
  ý: "y",
  ž: "z",
};

/** Stabilní textový klíč pro matching. Nemění veřejný název produktu. */
export function normalizeMatchingText(value: unknown): string | null {
  if (value == null) return null;
  const normalized = String(value)
    .trim()
    .toLocaleLowerCase("cs-CZ")
    .replace(/[áčďéěíňóřšťúůýž]/g, (char) => DIACRITIC_MAP[char] ?? char)
    .replace(/(\d),(\d)/g, "$1.$2")
    .replace(/[^a-z0-9.%]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");
  return normalized || null;
}

/** Převod fyzického množství do společné základní jednotky. */
export function normalizeMatchingQuantity(
  rawValue: unknown,
  rawUnit: unknown,
): NormalizedQuantity | null {
  const value = Number(rawValue);
  if (!Number.isFinite(value) || value <= 0) return null;
  const unit = String(rawUnit ?? "").trim().toLowerCase();

  if (["g", "gram", "grams"].includes(unit)) {
    return { value: value / 1000, unit: "kg" };
  }
  if (["kg", "kilogram", "kilograms"].includes(unit)) {
    return { value, unit: "kg" };
  }
  if (["ml", "milliliter", "millilitre"].includes(unit)) {
    return { value: value / 1000, unit: "l" };
  }
  if (["l", "lt", "liter", "litre"].includes(unit)) {
    return { value, unit: "l" };
  }
  if (["ks", "pc", "pcs", "piece", "pieces"].includes(unit)) {
    return { value, unit: "ks" };
  }
  return null;
}

export function quantitiesMatch(
  left: NormalizedQuantity | null,
  right: NormalizedQuantity | null,
  tolerance = 0.001,
): boolean {
  if (!left || !right || left.unit !== right.unit) return false;
  return Math.abs(left.value - right.value) <= tolerance;
}
