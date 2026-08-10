export type BrandType = "private_label" | "manufacturer";

/**
 * První verze: podle store_id + brand (lower case).
 * brand null/undefined → null.
 */
export function computeBrandType(
  storeId: unknown,
  brand: unknown,
): BrandType | null {
  if (brand == null || brand === undefined) return null;

  const brandStr = String(brand).trim();
  if (brandStr === "") return null;

  const store = String(storeId ?? "").trim().toLowerCase();
  const b = brandStr.toLowerCase();

  if (store === "lidl" && b === "pilos") return "private_label";
  if (store === "kaufland" && b.startsWith("k-")) return "private_label";
  if (store === "tesco" && b.startsWith("tesco")) return "private_label";

  return "manufacturer";
}
