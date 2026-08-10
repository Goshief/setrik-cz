import { OFFERS_VISIBLE_COLUMN_LIST } from "./fetchOffersVisible";

function escapeCsvCell(v: unknown): string {
  if (v == null) return "";
  const s = String(v);
  if (/[",\n\r]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

/** Nabídky → CSV (UTF-8 s BOM pro Excel). Sloupce podle OFFERS_VISIBLE_COLUMN_LIST + dynamické z řádku. */
export function offersToCsv(rows: Record<string, unknown>[]): string {
  const keys = new Set<string>();
  for (const col of OFFERS_VISIBLE_COLUMN_LIST) {
    keys.add(col);
  }
  for (const row of rows) {
    for (const k of Object.keys(row)) {
      keys.add(k);
    }
  }
  const header = [...keys];

  const lines = [
    header.map((h) => escapeCsvCell(h)).join(","),
    ...rows.map((row) =>
      header.map((k) => escapeCsvCell(row[k])).join(","),
    ),
  ];

  return "\uFEFF" + lines.join("\r\n");
}
