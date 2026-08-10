export type DisplayTitle = string;

type TitleLike = {
  editorial_title?: string | null;
  extracted_name?: string | null;
  normalized_name?: string | null;
  editorial_source_metadata?: Record<string, { source?: unknown; confidence?: unknown; value?: unknown }> | null;
  search_keywords?: string[] | null;
  editorial_keywords?: string[] | null;
};

function nonEmptyString(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function stringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item): item is string => typeof item === "string")
    .map((item) => item.trim())
    .filter(Boolean);
}

export function getDisplayTitle(offer: TitleLike): DisplayTitle {
  return (
    nonEmptyString(offer.editorial_title) ??
    nonEmptyString(offer.extracted_name) ??
    nonEmptyString(offer.normalized_name) ??
    "Bez názvu"
  );
}

export function getTitleSource(offer: TitleLike): string {
  const source = offer.editorial_source_metadata?.title?.source;
  return typeof source === "string" && source.trim() ? source.trim() : "fallback";
}

export function getRawTitle(offer: TitleLike): string {
  const metadataValue = offer.editorial_source_metadata?.title_raw?.value;
  return nonEmptyString(metadataValue) ?? nonEmptyString(offer.extracted_name) ?? "";
}

export function getCanonicalTitle(offer: TitleLike): string {
  const metadataValue = offer.editorial_source_metadata?.title_canonical?.value;
  return nonEmptyString(metadataValue) ?? getDisplayTitle(offer);
}

export function getTitleSearchCorpus(offer: TitleLike): string {
  const corpus = [
    getDisplayTitle(offer),
    getRawTitle(offer),
    nonEmptyString(offer.normalized_name),
    ...stringArray(offer.search_keywords),
    ...stringArray(offer.editorial_keywords),
  ]
    .filter(Boolean)
    .join(" ")
    .trim();
  return corpus;
}
