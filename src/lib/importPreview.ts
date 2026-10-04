/**
 * Náhled importu před zápisem. Nic neukládá.
 * Karanténu počítá stejnými pravidly jako ostrý import.
 */

import { classifyImportProduct, type ImportProduct, type QuarantineReason } from "@/lib/importClassify";

const REASON_LABEL: Record<QuarantineReason, string> = {
  missing_store_id: "Chybí obchod.",
  missing_source_type: "Chybí typ zdroje.",
  missing_currency: "Chybí měna.",
  missing_name: "Chybí název.",
  missing_price: "Chybí cena.",
  negative_price: "Cena je záporná.",
  invalid_date_range: "Platnost do je dřív než platnost od.",
};

export type ImportPreviewIssue = {
  index: number;
  name: string;
  reason: QuarantineReason;
  message: string;
};

export type ImportPreviewDuplicate = {
  key: string;
  indexes: number[];
  name: string;
};

export type ImportPreviewResult = {
  total: number;
  accepted: number;
  quarantined: ImportPreviewIssue[];
  duplicates: ImportPreviewDuplicate[];
};

function rowName(product: ImportProduct): string {
  const name = product.extracted_name ?? product.normalized_name;
  return typeof name === "string" && name.trim() ? name.trim() : "Bez názvu";
}

function priceKey(value: unknown): string {
  const text = String(value ?? "").trim().replace(/\s/g, "").replace(",", ".");
  const parsed = Number(text);
  return Number.isFinite(parsed) ? parsed.toFixed(2) : text.toLowerCase();
}

function duplicateKey(product: ImportProduct): string {
  const store = String(product.store_id ?? "").trim().toLowerCase();
  const name = rowName(product).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ");
  return `${store}|${name}|${priceKey(product.price_total)}`;
}

export function previewImportBatch(products: ImportProduct[]): ImportPreviewResult {
  const quarantined: ImportPreviewIssue[] = [];
  const groups = new Map<string, { indexes: number[]; name: string }>();

  products.forEach((product, index) => {
    const classified = classifyImportProduct(product);
    if (!classified.ok) {
      quarantined.push({
        index,
        name: rowName(product),
        reason: classified.quarantine_reason,
        message: REASON_LABEL[classified.quarantine_reason],
      });
    }
    const key = duplicateKey(product);
    const group = groups.get(key) ?? { indexes: [], name: rowName(product) };
    group.indexes.push(index);
    groups.set(key, group);
  });

  const duplicates = [...groups.entries()]
    .filter(([, group]) => group.indexes.length > 1)
    .map(([key, group]) => ({ key, indexes: group.indexes, name: group.name }));

  return {
    total: products.length,
    accepted: products.length - quarantined.length,
    quarantined,
    duplicates,
  };
}
