import { normalizeSearchQuery } from "./normalizeSearchQuery";

export type ParsedPackSize = {
  value: number;
  unit: "g" | "kg" | "ml" | "l" | "ks" | null;
  normalizedValue: number | null;
  normalizedUnit: string | null;
};

function parseDecimal(raw: string): number | null {
  const n = Number(raw.replace(",", "."));
  return Number.isFinite(n) ? n : null;
}

/** Pull first explicit pack token like `2l`, `500 ml`, `1kg`, `0,5 l`. */
export function extractPackSizeFromQuery(query: string): ParsedPackSize | null {
  const normalized = normalizeSearchQuery(query);
  const re =
    /\b(\d+[,.]?\d*)\s*(kg|g|ks|l|ml)\b|\b(\d+[,.]?\d*)\s*(kilogram|gram|kus|lit|r|millilit)\w*\b/u;
  const m = normalized.match(re);
  if (!m) return null;

  const qtyRaw = (m[1] ?? m[3] ?? "").trim();
  const unitRaw = (m[2] ?? m[4] ?? "").trim().toLowerCase();
  const value = parseDecimal(qtyRaw);
  if (value == null || value <= 0) return null;

  let unit: ParsedPackSize["unit"] = null;
  if (unitRaw === "kg" || unitRaw.startsWith("kilogram")) unit = "kg";
  else if (unitRaw === "g" || unitRaw.startsWith("gram")) unit = "g";
  else if (unitRaw === "l" || unitRaw.startsWith("lit")) unit = "l";
  else if (unitRaw === "ml" || unitRaw.startsWith("millilit")) unit = "ml";
  else if (unitRaw === "ks" || unitRaw.startsWith("kus")) unit = "ks";

  let normalizedValue: number | null = null;
  let normalizedUnit: string | null = null;
  if (unit === "kg") {
    normalizedValue = value * 1000;
    normalizedUnit = "g";
  } else if (unit === "g") {
    normalizedValue = value;
    normalizedUnit = "g";
  } else if (unit === "l") {
    normalizedValue = value * 1000;
    normalizedUnit = "ml";
  } else if (unit === "ml") {
    normalizedValue = value;
    normalizedUnit = "ml";
  } else if (unit === "ks") {
    normalizedValue = value;
    normalizedUnit = "ks";
  }

  return { value, unit, normalizedValue, normalizedUnit };
}
