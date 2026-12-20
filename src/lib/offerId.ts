declare const importIdBrand: unique symbol;
declare const offerIdBrand: unique symbol;
declare const quarantineOfferIdBrand: unique symbol;

/** UUID primárního klíče `imports.id`. */
export type ImportId = string & { readonly [importIdBrand]: "ImportId" };

/** Kladný celočíselný desetinný text z BIGINT `offers_raw.id`. */
export type OfferId = string & { readonly [offerIdBrand]: "OfferId" };

/** Kladný celočíselný desetinný text z BIGINT `offers_quarantine.id`. */
export type QuarantineOfferId = string & {
  readonly [quarantineOfferIdBrand]: "QuarantineOfferId";
};

const POSTGRES_UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const POSITIVE_DECIMAL_ID_PATTERN = /^[1-9]\d*$/;

export function isImportId(value: string): value is ImportId {
  return POSTGRES_UUID_PATTERN.test(value);
}

export function parseImportId(value: unknown): ImportId {
  if (typeof value !== "string" || !isImportId(value)) {
    throw new TypeError("ImportId musí být UUID text v kanonickém formátu.");
  }
  return value;
}

export function isDecimalOfferId(value: string): value is OfferId {
  return POSITIVE_DECIMAL_ID_PATTERN.test(value);
}

export function parseOfferId(value: unknown): OfferId {
  if (typeof value !== "string" || !isDecimalOfferId(value)) {
    throw new TypeError("OfferId musí být kladný celočíselný desetinný text.");
  }
  return value;
}

export function parseQuarantineOfferId(value: unknown): QuarantineOfferId {
  if (
    typeof value !== "string" ||
    !POSITIVE_DECIMAL_ID_PATTERN.test(value)
  ) {
    throw new TypeError(
      "QuarantineOfferId musí být kladný celočíselný desetinný text.",
    );
  }
  return value as QuarantineOfferId;
}

/**
 * Tolerantní adapter pro hodnotu z DB klienta. Preferovaný a bezeztrátový tvar
 * je text; bigint a bezpečné integer číslo podporujeme jen na této DB hranici.
 */
export function normalizeDatabaseOfferId(id: unknown): OfferId {
  if (typeof id === "string") return parseOfferId(id);
  if (typeof id === "bigint") return parseOfferId(id.toString());
  if (typeof id === "number" && Number.isSafeInteger(id)) {
    return parseOfferId(String(id));
  }
  throw new TypeError(
    "DB vrátila neplatné offers_raw.id; očekáván kladný desetinný text bez ztráty přesnosti.",
  );
}

/**
 * Stabilní ID pro UI/storage. Neplatné vstupy vrací jako prázdný řetězec kvůli
 * kompatibilitě existujících call sites, ale nikdy je neopravuje ani nezaokrouhluje.
 */
export function stableOfferIdString(id: unknown): OfferId | "" {
  try {
    if (typeof id === "string") return parseOfferId(id);
    if (typeof id === "bigint") return parseOfferId(id.toString());
    return "";
  } catch {
    return "";
  }
}

export function offerCardMapKey(offer: { id: string }): string {
  if (/^page-note-[a-f0-9-]{36}-\d+$/.test(offer.id)) return offer.id;
  return stableOfferIdString(offer.id);
}
