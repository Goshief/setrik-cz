/**
 * Kontrola cen a povinných údajů nabídky.
 * Nepočítá úsporu. Když chybí důvěryhodný základ, jen pojmenuje díru.
 */

export type CatalogQualityRow = {
  id: string;
  title: string;
  price: number | null;
  unitPrice: number | null;
  packQuantity: number | null;
  packUnit: string | null;
  imageUrl: string | null;
  validTo: string | null;
  loyaltyPrice: number | null;
  standardPrice: number | null;
};

export type QualityIssueCode =
  | "missing_price"
  | "nonpositive_price"
  | "suspicious_low_price"
  | "missing_pack"
  | "missing_unit_price"
  | "missing_image"
  | "expired"
  | "loyalty_above_standard";

export type QualityIssue = {
  offerId: string;
  title: string;
  code: QualityIssueCode;
  message: string;
  href: string;
};

const SUSPICIOUS_PRICE_CZK = 1;

export function inspectCatalogQuality(rows: CatalogQualityRow[], today: string): QualityIssue[] {
  const issues: QualityIssue[] = [];
  for (const row of rows) {
    const href = `/admin/editor?offerId=${encodeURIComponent(row.id)}`;
    const push = (code: QualityIssueCode, message: string) => {
      issues.push({ offerId: row.id, title: row.title || "Nabídka bez názvu", code, message, href });
    };

    if (row.price == null) push("missing_price", "Chybí cena.");
    else if (row.price <= 0) push("nonpositive_price", "Cena je nulová nebo záporná.");
    else if (row.price < SUSPICIOUS_PRICE_CZK) {
      push("suspicious_low_price", "Cena je podezřele nízká a nemá se z ní počítat přesná úspora.");
    }

    if (row.packQuantity == null || !row.packUnit) {
      push("missing_pack", "Chybí množství nebo jednotka balení.");
    } else if (row.unitPrice == null) {
      push("missing_unit_price", "Balení je vyplněné, ale chybí jednotková cena.");
    }

    if (!row.imageUrl) push("missing_image", "Chybí obrázek.");

    if (row.validTo && row.validTo < today) {
      push("expired", "Platnost skončila. Nabídka má být mimo veřejný web.");
    }

    if (
      row.loyaltyPrice != null &&
      row.standardPrice != null &&
      row.loyaltyPrice > row.standardPrice
    ) {
      push("loyalty_above_standard", "Členská cena je vyšší než běžná cena.");
    }
  }
  return issues;
}

export function finiteCatalogNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value !== "string" || !value.trim()) return null;
  const parsed = Number(value.trim().replace(/\s/g, "").replace(",", "."));
  return Number.isFinite(parsed) ? parsed : null;
}
