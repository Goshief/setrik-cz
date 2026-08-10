/**
 * Když v DB chybí pack_* / unit_*, zkusíme vyčíst z názvu produktu (letáky často mají vše v jednom řetězci).
 */

export type PackHintsFromName = {
  packQty: string | null;
  unitQty: string | null;
  unit: string | null;
};

const EMPTY: PackHintsFromName = {
  packQty: null,
  unitQty: null,
  unit: null,
};

/**
 * Např. „Pivo lager 6×500 ml“, „320 g“, „8 rolí“, „3 kg“.
 */
export function extractPackHintsFromName(
  name: string | null | undefined,
): PackHintsFromName {
  if (name == null || typeof name !== "string") return EMPTY;
  const s = name.trim();
  if (s === "") return EMPTY;

  // 6×500 ml, 6 x 500 ml, 6x500ml
  const mul = s.match(
    /(\d+)\s*[×x]\s*(\d+(?:[.,]\d+)?)\s*(ml|g|kg|l)\b/i,
  );
  if (mul) {
    return {
      packQty: mul[1]!,
      unitQty: mul[2]!.replace(",", "."),
      unit: mul[3]!.toLowerCase(),
    };
  }

  // 8 rolí
  const rol = s.match(/(\d+)\s*rol(?:í|i|e)\b/i);
  if (rol) {
    return {
      packQty: rol[1]!,
      unitQty: null,
      unit: "rolí",
    };
  }

  // 320 g, 400 ml, 3 kg, 3,5 kg
  const simple = s.match(/(\d+(?:[.,]\d+)?)\s*(ml|g|kg|l)\b/i);
  if (simple) {
    return {
      packQty: null,
      unitQty: simple[1]!.replace(",", "."),
      unit: simple[2]!.toLowerCase(),
    };
  }

  return EMPTY;
}

/**
 * Odstraní z konce názvu hmotnost/objem/kusy (např. „320 g“, „6×500 ml“), které patří do sloupců balení.
 * V DB může zůstat plný `extracted_name`; v tabulce a na kartách zobrazíme jen „čistý“ název.
 */
export function stripTrailingPackSizeFromName(
  name: string | null | undefined,
): string | null {
  if (name == null || typeof name !== "string") return null;
  let s = name.trim();
  if (s === "") return null;
  let prev = "";
  while (s !== prev) {
    prev = s;
    s = s
      .replace(/\s+\d+\s*[×x]\s*\d+(?:[.,]\d+)?\s*(ml|g|kg|l)\b\s*$/i, "")
      .trim();
    s = s
      .replace(/\s+\d+(?:[.,]\d+)?\s*(g|ml|kg|l|mg)\b\s*$/i, "")
      .trim();
    s = s.replace(/\s+\d+(?:[.,]\d+)?\s*(ks|kks)\b\s*$/i, "").trim();
  }
  return s.length > 0 ? s : null;
}

/**
 * Text před první číslicí — často „název produktu“ bez hmotnosti (pro sloupec Značka, když brand v DB chybí).
 */
export function extractTitleBeforeFirstDigit(
  name: string | null | undefined,
): string | null {
  if (name == null || typeof name !== "string") return null;
  const s = name.trim();
  if (s === "") return null;
  const idx = s.search(/\d/);
  if (idx <= 0) return null;
  const t = s.slice(0, idx).trim().replace(/\s+$/, "");
  return t.length > 0 ? t : null;
}
