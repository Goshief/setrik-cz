import type { SupabaseClient } from "@supabase/supabase-js";
import { brandCanonical } from "./canonicalFields";
import { formatSupabaseError } from "./formatSupabaseError";

export type BrandType = "private_label" | "manufacturer";

export type BrandAliasRow = {
  id: number;
  alias: string;
  canonical_brand: string | null;
  brand_type: string | null;
  manufacturer_name: string | null;
};

export type BrandDerivationAuditSource =
  | "input_alias"
  | "input_no_alias"
  | "fallback_null";

export type BrandDerivationAudit = {
  source: BrandDerivationAuditSource;
  aliasId: number | null;
  reason: string;
  explicitInputBrand: string | null;
  matchedAlias: string | null;
  canonicalBrandFromAlias: string | null;
  manufacturerName: string | null;
};

export type BrandResolution = {
  brand: string | null;
  brand_canonical: string | null;
  brand_type: BrandType | null;
  audit: BrandDerivationAudit;
};

export type BrandTypeDerivationConfig = {
  aliases: BrandAliasRow[];
};

function trimToNull(value: unknown): string | null {
  if (value == null) return null;
  const text = String(value).trim();
  return text === "" ? null : text;
}

function normalizeLookup(value: string | null): string | null {
  if (value == null) return null;

  const folded = value
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .trim()
    .replace(/\s+/g, " ");

  return folded === "" ? null : folded;
}

function normalizeBrandType(value: string | null): BrandType | null {
  if (value == null) return null;
  const normalized = value.trim().toLowerCase();
  if (normalized === "private_label" || normalized === "manufacturer") {
    return normalized;
  }
  return null;
}

function isSupabaseClientLike(value: unknown): value is SupabaseClient {
  return Boolean(value) && typeof (value as SupabaseClient).from === "function";
}

let cachedConfig: BrandTypeDerivationConfig | null = null;

export async function loadBrandTypeDerivationConfig(
  supabase: SupabaseClient,
  options?: { refresh?: boolean },
): Promise<BrandTypeDerivationConfig> {
  if (!options?.refresh && cachedConfig) {
    return cachedConfig;
  }

  const { data, error } = await supabase
    .from("brand_aliases")
    .select("id, alias, canonical_brand, brand_type, manufacturer_name")
    .order("id", { ascending: true });

  if (error) {
    throw new Error(formatSupabaseError(error));
  }

  cachedConfig = {
    aliases: ((data ?? []) as BrandAliasRow[]).slice().sort((a, b) => a.id - b.id),
  };

  return cachedConfig;
}

export function clearBrandTypeDerivationConfigCache() {
  cachedConfig = null;
}

function findAlias(
  aliases: BrandAliasRow[],
  explicitBrand: string,
): BrandAliasRow | null {
  const normalized = normalizeLookup(explicitBrand);
  if (!normalized) return null;

  const matches = aliases
    .filter((alias) => normalizeLookup(alias.alias) === normalized)
    .slice()
    .sort((a, b) => {
      const aHasBrandType = normalizeBrandType(a.brand_type) != null;
      const bHasBrandType = normalizeBrandType(b.brand_type) != null;
      if (aHasBrandType !== bHasBrandType) {
        return aHasBrandType ? -1 : 1;
      }

      const aHasCanonical = trimToNull(a.canonical_brand) != null;
      const bHasCanonical = trimToNull(b.canonical_brand) != null;
      if (aHasCanonical !== bHasCanonical) {
        return aHasCanonical ? -1 : 1;
      }

      return a.id - b.id;
    });

  return matches[0] ?? null;
}

function buildResolution(
  brand: string | null,
  brandCanonicalValue: string | null,
  brandType: BrandType | null,
  audit: BrandDerivationAudit,
): BrandResolution {
  return {
    brand,
    brand_canonical: brandCanonicalValue,
    brand_type: brandType,
    audit,
  };
}

export function resolveBrandTypeFromConfig(
  row: Record<string, unknown>,
  config: BrandTypeDerivationConfig,
): BrandResolution {
  const explicitInputBrand = trimToNull(row.brand);

  if (!explicitInputBrand) {
    return buildResolution(null, null, null, {
      source: "fallback_null",
      aliasId: null,
      reason: "no usable input brand; brand_type stays null",
      explicitInputBrand: null,
      matchedAlias: null,
      canonicalBrandFromAlias: null,
      manufacturerName: null,
    });
  }

  const alias = findAlias(config.aliases, explicitInputBrand);
  if (alias) {
    const canonicalBrandFromAlias =
      trimToNull(alias.canonical_brand) ?? explicitInputBrand;
    return buildResolution(
      explicitInputBrand,
      brandCanonical(canonicalBrandFromAlias),
      normalizeBrandType(alias.brand_type),
      {
        source: "input_alias",
        aliasId: alias.id,
        reason:
          "explicit input brand matched brand_aliases; alias supplied canonical brand and brand_type",
        explicitInputBrand,
        matchedAlias: trimToNull(alias.alias),
        canonicalBrandFromAlias: trimToNull(alias.canonical_brand),
        manufacturerName: trimToNull(alias.manufacturer_name),
      },
    );
  }

  return buildResolution(
    explicitInputBrand,
    brandCanonical(explicitInputBrand),
    null,
    {
      source: "input_no_alias",
      aliasId: null,
      reason:
        "explicit input brand had no matching alias; canonical brand falls back to normalized input and brand_type stays null",
      explicitInputBrand,
      matchedAlias: null,
      canonicalBrandFromAlias: null,
      manufacturerName: null,
    },
  );
}

export async function resolveBrandTypeForImportRow(
  row: Record<string, unknown>,
  configOrSupabase: BrandTypeDerivationConfig | SupabaseClient,
): Promise<BrandResolution> {
  const config = isSupabaseClientLike(configOrSupabase)
    ? await loadBrandTypeDerivationConfig(configOrSupabase)
    : (configOrSupabase as BrandTypeDerivationConfig);

  return resolveBrandTypeFromConfig(row, config);
}
