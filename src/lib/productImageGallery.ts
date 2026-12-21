import type { SupabaseClient } from "@supabase/supabase-js";
import type { OfferRow } from "@/lib/offerDisplay";
import {
  czechStorageBaseFromKey,
  getProductTypeImageUrl,
  inferProductTypeImageKey,
  isTrustedProductTypeStorageKey,
} from "@/lib/product-types";
import { PRODUCT_TYPE_IMAGE_MATCH_ALIASES } from "../../product-types/catalog";

const PRODUCT_TYPES_BUCKET = "product-types";

export type ProductImageCandidate = {
  id: string;
  imageUrl: string;
  storageKey: string;
  label: string;
  readableName: string;
  canonicalType: string;
  aliases: string[];
  searchKeywords: string[];
  negativeAliases: string[];
  altText: string;
  source: "product-types-storage" | "offer-url";
  score: number;
  reasons: string[];
  rejectedReasons: string[];
  recommended: boolean;
};

export type ProductImageContext = {
  offerId?: string | number | null;
  title?: string | null;
  entityKey?: string | null;
  matchingKey?: string | null;
  category?: string | null;
  subcategory?: string | null;
  storeLabel?: string | null;
  brand?: string | null;
  imageUrl?: string | null;
  candidateImageUrl?: string | null;
  approvedImageKey?: string | null;
  imageKey?: string | null;
  suggestedImageKey?: string | null;
};

function text(value: unknown): string {
  return String(value ?? "").trim();
}

function norm(value: unknown): string {
  return text(value)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");
}

function tokenSet(value: unknown): Set<string> {
  return new Set(norm(value).split(" ").filter((token) => token.length > 1));
}

/** Only collapse verified sibling files; never assume that a missing WebP exists. */
export function preferredProductImageObjectNames(objects: readonly { name: string }[]): string[] {
  const names = [...new Set(objects.map((object) => text(object.name))
    .filter((name) => /\.(png|jpe?g|webp)$/i.test(name)))];
  const present = new Set(names);
  return names.filter((name) => !(
    /\.png$/i.test(name) &&
    present.has(name.replace(/\.png$/i, ".webp"))
  ));
}

function keyBase(value: string): string {
  return czechStorageBaseFromKey(value).replace(/\.(png|jpg|jpeg|webp)$/i, "");
}

type ProductImageMetadata = {
  readableName: string;
  canonicalType: string;
  aliases?: string[];
  searchKeywords?: string[];
  negativeAliases?: string[];
};

const PRODUCT_IMAGE_METADATA: Record<string, ProductImageMetadata> = {
  banan: {
    readableName: "Banán",
    canonicalType: "banan",
    aliases: ["banán", "banany", "banány"],
    searchKeywords: ["ovoce"],
    negativeAliases: ["hrozny", "hroznové víno"],
  },
  brokolice: {
    readableName: "Brokolice",
    canonicalType: "brokolice",
    aliases: ["brok", "brokolice"],
    searchKeywords: ["zelenina"],
  },
  chipsy: {
    readableName: "Chipsy",
    canonicalType: "chipsy",
    aliases: ["chips", "brambůrky", "bramburky"],
    searchKeywords: ["slané", "slane"],
  },
  cola: {
    readableName: "Cola",
    canonicalType: "cola",
    aliases: ["coca cola", "kola"],
    searchKeywords: ["limonada", "limonáda", "napoj", "nápoj"],
  },
  cottage: {
    readableName: "Cottage",
    canonicalType: "cottage",
    aliases: ["cottage cheese"],
    searchKeywords: ["sýr", "syr"],
    negativeAliases: ["eidam"],
  },
  bily_jogurt: {
    readableName: "Bílý jogurt",
    canonicalType: "bily_jogurt",
    aliases: ["bílý jogurt", "jogurt bílý"],
    searchKeywords: ["jogurt", "mléčné"],
    negativeAliases: ["ovocný jogurt"],
  },
  jogurt: {
    readableName: "Jogurt",
    canonicalType: "jogurt",
    aliases: ["jogurty"],
    searchKeywords: ["mléčné"],
  },
  hrozny: {
    readableName: "Hrozny",
    canonicalType: "hrozny",
    aliases: ["hroznové víno", "hroznove vino"],
    searchKeywords: ["ovoce"],
    negativeAliases: ["banan", "banán", "banany", "banány"],
  },
  jablko: {
    readableName: "Jablko",
    canonicalType: "jablko",
    aliases: ["jablka", "jab"],
    searchKeywords: ["ovoce"],
    negativeAliases: ["jablečný džus", "jablecny dzus", "džus", "dzus"],
  },
  jahody: {
    readableName: "Jahody",
    canonicalType: "jahody",
    aliases: ["jahoda", "jah"],
    searchKeywords: ["ovoce"],
  },
  rybi_prsty: {
    readableName: "Rybí prsty",
    canonicalType: "rybi_prsty",
    aliases: ["rybí prsty", "rybi prsty"],
    searchKeywords: ["ryba", "ryby", "mrazene", "mražené"],
  },
  syr: {
    readableName: "Sýr",
    canonicalType: "syr",
    aliases: ["sýr", "eidam", "gouda"],
    searchKeywords: ["mléčné", "mlecne"],
  },
  tunak: {
    readableName: "Tuňák",
    canonicalType: "tunak",
    aliases: ["tuňák", "tunak"],
    searchKeywords: ["konzerva"],
  },
};

function defaultReadableName(base: string): string {
  return base
    .replace(/[_-]+/g, " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

function metadataForStorageKey(storageKey: string): Required<ProductImageMetadata> {
  const base = keyBase(storageKey);
  const metadata = PRODUCT_IMAGE_METADATA[base];
  const catalogAliases = PRODUCT_TYPE_IMAGE_MATCH_ALIASES[
    `${base}.png` as keyof typeof PRODUCT_TYPE_IMAGE_MATCH_ALIASES
  ] ?? [];
  return {
    readableName: metadata?.readableName ?? defaultReadableName(base),
    canonicalType: metadata?.canonicalType ?? base,
    aliases: [...new Set([...(metadata?.aliases ?? []), ...catalogAliases])],
    searchKeywords: metadata?.searchKeywords ?? [],
    negativeAliases: metadata?.negativeAliases ?? [],
  };
}

function searchFields(item: ProductImageCandidate): string[] {
  return [
    item.storageKey,
    keyBase(item.storageKey),
    item.label,
    item.readableName,
    item.canonicalType,
    ...item.aliases,
    ...item.searchKeywords,
  ];
}

function matchesSearchField(field: string, query: string): boolean {
  const haystack = norm(field);
  const needle = norm(query);
  if (!needle) return true;
  if (haystack.includes(needle)) return true;
  return haystack.split(" ").some((token) => token.startsWith(needle));
}

function blockedByNegativeAlias(item: ProductImageCandidate, query: string): boolean {
  const needle = norm(query);
  if (!needle) return false;
  return item.negativeAliases.some((alias) => {
    const normalizedAlias = norm(alias);
    return normalizedAlias === needle || normalizedAlias.includes(needle) || needle.includes(normalizedAlias);
  });
}

export function searchProductImageCandidates(
  items: ProductImageCandidate[],
  query: string,
): ProductImageCandidate[] {
  const q = norm(query);
  if (!q) return items.filter((item) => item.recommended);

  return items
    .filter((item) => !blockedByNegativeAlias(item, q))
    .filter((item) => searchFields(item).some((field) => matchesSearchField(field, q)))
    .sort((a, b) => Number(b.recommended) - Number(a.recommended) || b.score - a.score || a.readableName.localeCompare(b.readableName));
}

function scoreStorageKey(
  storageKey: string,
  context: ProductImageContext,
): Omit<
  ProductImageCandidate,
  | "id"
  | "imageUrl"
  | "storageKey"
  | "label"
  | "readableName"
  | "canonicalType"
  | "aliases"
  | "searchKeywords"
  | "negativeAliases"
  | "altText"
  | "source"
> {
  const base = keyBase(storageKey);
  const baseNorm = norm(base);
  const reasons: string[] = [];
  const rejectedReasons: string[] = [];
  let score = 0;

  const entity = norm(context.entityKey);
  const matching = norm(context.matchingKey);
  const title = norm(context.title);
  const brand = norm(context.brand);

  if (entity && (entity === baseNorm || entity.startsWith(`${baseNorm} `))) {
    score += 1;
    reasons.push("entity_key_match");
  }
  if (matching && tokenSet(matching).has(baseNorm)) {
    score += 0.9;
    reasons.push("matching_key_token_match");
  }
  if (title && tokenSet(title).has(baseNorm)) {
    score += 0.8;
    reasons.push("title_token_match");
  }
  if (brand && tokenSet(brand).has(baseNorm)) {
    score += 0.3;
    reasons.push("brand_token_match");
  }
  const inferred = inferProductTypeImageKey(
    context.title,
    context.brand,
    [context.entityKey, context.matchingKey, context.category, context.subcategory].filter(Boolean).join(" "),
  );
  if (inferred && keyBase(inferred) === base) {
    score += 0.95;
    reasons.push("resolver_inferred_key_match");
  }

  if (!isTrustedProductTypeStorageKey(storageKey)) {
    rejectedReasons.push("untrusted_storage_key");
    score = 0;
  }

  return {
    score: Number(Math.min(score, 1).toFixed(3)),
    reasons,
    rejectedReasons,
    recommended: score >= 0.6 && rejectedReasons.length === 0,
  };
}

function urlCandidate(url: string | null | undefined, label: string, reasons: string[]): ProductImageCandidate | null {
  const clean = text(url);
  if (!/^https?:\/\//i.test(clean)) return null;
  const placeholder = /placehold\.co\//i.test(clean);
  const storageUrl = getProductTypeImageUrl(clean);
  if (placeholder || !storageUrl) return null;
  return {
    id: storageUrl,
    imageUrl: storageUrl,
    storageKey: storageUrl,
    label,
    altText: label,
    source: "offer-url",
    readableName: label,
    canonicalType: label,
    aliases: [],
    searchKeywords: [],
    negativeAliases: [],
    score: 1,
    reasons,
    rejectedReasons: [],
    recommended: true,
  };
}

export function contextFromOffer(offer: OfferRow): ProductImageContext {
  return {
    offerId: offer.id,
    title: offer.editorial_title ?? offer.extracted_name ?? offer.normalized_name,
    entityKey: offer.editorial_entity_key ?? offer.product_family_key,
    matchingKey: offer.editorial_matching_key,
    category: offer.category,
    subcategory: offer.subcategory,
    storeLabel: offer.editorial_store_label ?? (offer.store_id == null ? null : String(offer.store_id)),
    brand: offer.brand,
    imageUrl: offer.editorial_image_url ?? offer.image_url,
    candidateImageUrl: offer.candidate_image_url,
    approvedImageKey: offer.approved_image_key,
    imageKey: offer.image_key,
    suggestedImageKey: offer.suggested_image_key,
  };
}

export async function loadProductImageCandidates(
  supabase: SupabaseClient,
  context: ProductImageContext,
  options: { includeAll?: boolean; limit?: number; searchBoost?: string } = {},
): Promise<ProductImageCandidate[]> {
  const candidates = new Map<string, ProductImageCandidate>();

  for (const item of [
    urlCandidate(context.imageUrl, "Vybrany obrazek", ["manual_or_current_image_url"]),
    urlCandidate(context.candidateImageUrl, "Kandidat z importu", ["candidate_image_url"]),
  ]) {
    if (item) candidates.set(item.id, item);
  }

  const { data, error } = await supabase.storage
    .from(PRODUCT_TYPES_BUCKET)
    .list("", { limit: 1000, sortBy: { column: "name", order: "asc" } });
  if (error) throw new Error("Product image storage listing failed");

  for (const name of preferredProductImageObjectNames(data ?? [])) {
    const url = getProductTypeImageUrl(name);
    if (!url) continue;
    const score = scoreStorageKey(name, context);
    if (!options.includeAll && !score.recommended) continue;
    const metadata = metadataForStorageKey(name);
    candidates.set(`storage:${name}`, {
      id: `storage:${name}`,
      imageUrl: url,
      storageKey: name,
      label: metadata.readableName,
      readableName: metadata.readableName,
      canonicalType: metadata.canonicalType,
      aliases: metadata.aliases,
      searchKeywords: metadata.searchKeywords,
      negativeAliases: metadata.negativeAliases,
      altText: metadata.readableName,
      source: "product-types-storage",
      ...score,
    });
  }

  let list = [...candidates.values()].sort(
    (a, b) => b.score - a.score || a.label.localeCompare(b.label),
  );

  const boostRaw = options.searchBoost?.trim();
  if (boostRaw) {
    const hayTokens = norm(boostRaw)
      .split(" ")
      .filter((t) => t.length > 1);
    if (hayTokens.length > 0) {
      list = list
        .map((c) => {
          const hay = norm(
            [
              c.label,
              c.readableName,
              c.canonicalType,
              ...c.aliases,
              ...c.searchKeywords,
              ...c.reasons,
            ].join(" "),
          );
          const hits = hayTokens.filter((t) => hay.includes(t)).length;
          const bump = hits * 0.06;
          return {
            ...c,
            score: Number(Math.min(1, c.score + bump).toFixed(3)),
            reasons: hits > 0 ? [...c.reasons, `search:${hits}`] : c.reasons,
          };
        })
        .sort((a, b) => b.score - a.score || a.label.localeCompare(b.label));
    }
  }

  return list.slice(0, options.limit ?? 40);
}
