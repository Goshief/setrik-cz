import { getSupabaseUrlFromEnv } from "./supabaseEnv";
import {
  LEGACY_PRODUCT_TYPE_IMAGE_ALIASES,
  PRODUCT_TYPE_IMAGE_MATCH_ALIASES,
  PRODUCT_TYPE_IMAGE_KEYS,
} from "../../product-types/catalog";

export { PRODUCT_TYPE_IMAGE_KEYS } from "../../product-types/catalog";

const BUCKET = "product-types";

let warnedMissingStorageBase = false;

/**
 * Veřejná URL k souboru v bucketu `product-types`.
 * Bucket musí mít v Supabase zapnuté veřejné čtení (Public), jinak prohlížeč obrázek nestáhne.
 */
function publicObjectUrl(objectPath: string): string | null {
  const base = getSupabaseUrlFromEnv()?.replace(/\/+$/, "") ?? "";
  if (!base) {
    if (process.env.NODE_ENV === "development" && !warnedMissingStorageBase) {
      warnedMissingStorageBase = true;
      console.warn(
        "[setrik-product-types] NEXT_PUBLIC_SUPABASE_URL chybí nebo je prázdný — nelze složit odkaz na obrázky v bucketu product-types. Doplň v .env.local a restartuj dev server.",
      );
    }
    return null;
  }

  const encodedPath = objectPath
    .split("/")
    .filter((s) => s.length > 0)
    .map((seg) => encodeURIComponent(seg))
    .join("/");

  return `${base}/storage/v1/object/public/${BUCKET}/${encodedPath}`;
}

/**
 * Staré anglické klíče z DB → český kanonický objekt v bucketu.
 * Alias je pouze vstupní kompatibilita; resolver vždy sestaví českou URL.
 */
const LEGACY_BASE_TO_CZECH = Object.fromEntries(
  Object.entries(LEGACY_PRODUCT_TYPE_IMAGE_ALIASES).map(([legacy, key]) => [
    legacy,
    key.replace(/\.png$/, ""),
  ]),
) as Record<string, string>;

const CZECH_CATALOG_BASES = new Set(
  PRODUCT_TYPE_IMAGE_KEYS.map((key) => key.replace(/\.png$/, "")),
);

/** Obecný katalogový typ není fotografií konkrétního produktu. */
export function isGenericProductTypeStorageKey(
  raw: string | null | undefined,
): boolean {
  const value = String(raw ?? "").trim();
  if (!value) return false;
  return CZECH_CATALOG_BASES.has(czechStorageBaseFromKey(value));
}

const BAD_STORAGE_KEY_BASES = new Set([
  "fruit",
  "ovoce",
  "vegetable",
  "zelenina",
  "misc",
  "other",
  "generic",
  "unknown",
  "default",
  "berry",
  "berries",
  "citrus",
]);

function storageKeyBaseLower(imageKey: string): string {
  return imageKey
    .trim()
    .replace(/\.(png|jpg|jpeg|webp)$/i, "")
    .toLowerCase();
}

/** Základ názvu po přemapování z angličtiny. */
export function czechStorageBaseFromKey(raw: string): string {
  const base = storageKeyBaseLower(raw);
  return LEGACY_BASE_TO_CZECH[base] ?? base;
}

/**
 * Klíč je použitelný pro Storage URL: žádné generické špatné hodnoty,
 * po případné normalizaci angličtiny je základ v českém katalogu nebo jde o vlastní soubor.
 */
export function isTrustedProductTypeStorageKey(
  raw: string | null | undefined,
): boolean {
  const s = String(raw ?? "").trim();
  if (!s) return false;
  if (/^https?:\/\//i.test(s)) return false;
  const base0 = storageKeyBaseLower(s);
  if (BAD_STORAGE_KEY_BASES.has(base0)) return false;
  if (base0 === "placeholder") return false;

  const czechBase = czechStorageBaseFromKey(s);
  if (CZECH_CATALOG_BASES.has(czechBase)) return true;

  /* Vlastní upload (např. mandarinka.png, lidl-foo-2024.png) — pouze bezpečný název souboru. */
  if (/^[a-z0-9][a-z0-9._-]*\.(png|jpg|jpeg|webp)$/i.test(s)) return true;
  return false;
}

function normalizeStorageObjectPath(imageKey: string): string {
  const clean = imageKey
    .trim()
    .replace(/^\/+/, "")
    .replace(/^product-types\/+/, "");

  if (!clean) return "";

  const withExt = /\.[a-z0-9]{2,12}$/i.test(clean) ? clean : `${clean}.png`;
  const m = withExt.match(/^(.+)\.(png|jpg|jpeg|webp)$/i);
  if (!m) return withExt;

  const baseRaw = (m[1] ?? "").toLowerCase();
  const ext = (m[2] ?? "png").toLowerCase();
  const czechBase = LEGACY_BASE_TO_CZECH[baseRaw] ?? baseRaw;
  if (CZECH_CATALOG_BASES.has(czechBase)) return `${czechBase}.png`;
  return `${czechBase}.${ext}`;
}

/** `null` = chybí env nebo klíč; UI nezobrazí obrázek. */
export function getProductTypeImageUrl(imageKey?: string | null): string | null {
  if (imageKey == null || String(imageKey).trim() === "") return null;
  if (!isTrustedProductTypeStorageKey(String(imageKey).trim())) return null;

  const path = normalizeStorageObjectPath(String(imageKey).trim());
  if (!path) return null;

  return publicObjectUrl(path);
}

/**
 * Český fallback z názvu produktu — žádné anglické názvy souborů, žádné generické „sýr“ z názvu.
 */
export function inferProductTypeImageKey(
  offerName?: string | null,
  brand?: string | null,
  normalizedName?: string | null,
  productFamilyKey?: string | null,
  normalizedNameCanonical?: string | null,
  category?: string | null,
): string | null {
  const normalize = (value: string) =>
    value
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, " ")
      .trim()
      .replace(/\s+/g, " ");

  // Balení (1,5 l / 5 l / 100 g) zůstává jen jako nesouvisející token;
  // typ produktu určují slova z názvu, entity, normalizace a značky.
  const signal = normalize(
    [productFamilyKey, normalizedNameCanonical, normalizedName, offerName, brand]
      .filter(Boolean)
      .join(" "),
  );
  if (!signal) return null;
  const tokens = new Set(signal.split(" ").filter(Boolean));

  const hasAlias = (alias: string) => {
    const aliasTokens = normalize(alias).split(" ").filter(Boolean);
    return aliasTokens.length > 0 && aliasTokens.every((token) => tokens.has(token));
  };

  const priority = [
    "bily_jogurt.png",
    "kureci_prsa.png",
    "kureci_stehno.png",
    "platkovy_syr.png",
    "tvrdy_syr.png",
    "toastovy_chleb.png",
    "rybi_prsty.png",
    "hovezi_maso.png",
    "mlete_maso.png",
    "veprove_maso.png",
    "cola.png",
    ...PRODUCT_TYPE_IMAGE_KEYS,
  ] as const;

  for (const key of [...new Set<string>(priority)]) {
    const aliases = PRODUCT_TYPE_IMAGE_MATCH_ALIASES[
      key as keyof typeof PRODUCT_TYPE_IMAGE_MATCH_ALIASES
    ] ?? [];
    if (aliases.some(hasAlias)) return key;
  }

  // „Hroznové víno“ je ovoce jen při hmotnostním balení; nápoj v litrech
  // se nesmí zaměnit za hrozny.
  if (
    tokens.has("hroznove") &&
    tokens.has("vino") &&
    (tokens.has("g") || tokens.has("kg")) &&
    !tokens.has("l") &&
    !tokens.has("ml")
  ) {
    return "hrozny.png";
  }

  void category;
  return null;
}
