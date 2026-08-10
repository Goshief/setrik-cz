/**
 * Pravidla raw vs karanténa — **bez** závislosti na Supabase (lze testovat skriptem).
 */
import { parseImportPrice } from "./parseImportPrice";

/** Tvar jednoho produktu z importu – pole odpovídají sloupcům offers_raw (volitelné). */
export type ImportProduct = Record<string, unknown> & {
  store_id?: string | null;
  source_type?: string | null;
  currency?: string | null;
  extracted_name?: string | null;
  price_total?: number | string | null;
  valid_from?: string | null;
  valid_to?: string | null;
  brand?: string | null;
  pack_qty?: number | string | null;
  pack_unit?: string | null;
  pack_unit_qty?: number | string | null;
};

/** Důvody karantény (tvrdá binární pravidla). */
export type QuarantineReason =
  | "missing_store_id"
  | "missing_source_type"
  | "missing_currency"
  | "missing_name"
  | "missing_price"
  | "negative_price"
  | "invalid_date_range";

export type ClassifyResult =
  | { ok: true }
  | { ok: false; quarantine_reason: QuarantineReason };

function nonEmpty(value: unknown): boolean {
  if (value === null || value === undefined) return false;
  return String(value).trim() !== "";
}

function parseDate(value: unknown): Date | null {
  if (!nonEmpty(value)) return null;
  const t = Date.parse(String(value));
  if (Number.isNaN(t)) return null;
  return new Date(t);
}

/**
 * Binární pravidla pro řádek do offers_raw vs offers_quarantine.
 * Pořadí kontrol odpovídá zadání.
 */
export function classifyImportProduct(product: ImportProduct): ClassifyResult {
  if (!nonEmpty(product.store_id)) {
    return { ok: false, quarantine_reason: "missing_store_id" };
  }
  if (!nonEmpty(product.source_type)) {
    return { ok: false, quarantine_reason: "missing_source_type" };
  }
  if (!nonEmpty(product.currency)) {
    return { ok: false, quarantine_reason: "missing_currency" };
  }
  if (!nonEmpty(product.extracted_name)) {
    return { ok: false, quarantine_reason: "missing_name" };
  }

  const price = parseImportPrice(product.price_total);
  if (price === null) {
    return { ok: false, quarantine_reason: "missing_price" };
  }
  if (price < 0) {
    return { ok: false, quarantine_reason: "negative_price" };
  }

  const vf = parseDate(product.valid_from);
  const vt = parseDate(product.valid_to);
  if (nonEmpty(product.valid_from) && nonEmpty(product.valid_to)) {
    if (vf === null || vt === null || vt.getTime() < vf.getTime()) {
      return { ok: false, quarantine_reason: "invalid_date_range" };
    }
  }

  return { ok: true };
}
