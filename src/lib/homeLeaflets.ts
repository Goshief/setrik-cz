import { getSupabase, isSupabaseConfigured } from "./supabaseClient";

export type HomeLeafletPreview = {
  id: string;
  storeId: string;
  storeName: string;
  title: string;
  validFrom: string | null;
  validTo: string | null;
  coverUrl: string;
  href: string;
  createdAt: string | null;
};

type ImportRowLike = Record<string, unknown>;
type OfferRowLike = Record<string, unknown>;

const STORE_NAMES: Record<string, string> = {
  albert: "Albert",
  billa: "Billa",
  globus: "Globus",
  kaufland: "Kaufland",
  lidl: "Lidl",
  makro: "Makro",
  norma: "Norma",
  penny: "PENNY",
  tesco: "Tesco",
};

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : value == null ? "" : String(value).trim();
}

function ymd(value: unknown): string | null {
  const raw = text(value);
  const match = raw.match(/^(\d{4}-\d{2}-\d{2})/);
  return match?.[1] ?? null;
}

function importId(value: unknown): string {
  return text(value);
}

function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

function looksLikeImageUrl(value: string): boolean {
  if (!isHttpUrl(value)) return false;
  try {
    const pathname = new URL(value).pathname.toLowerCase();
    return /\.(?:avif|gif|jpe?g|png|webp)$/.test(pathname);
  } catch {
    return false;
  }
}

function metadataFromNote(note: unknown): Record<string, unknown> {
  const raw = text(note);
  if (!raw) return {};
  const line = raw
    .split(/\r?\n/)
    .find((entry) => entry.trim().startsWith("meta:"));
  if (!line) return {};
  try {
    const parsed = JSON.parse(line.trim().slice(5));
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : {};
  } catch {
    return {};
  }
}

function metadataForImport(row: ImportRowLike): Record<string, unknown> {
  if (row.meta && typeof row.meta === "object" && !Array.isArray(row.meta)) {
    return row.meta as Record<string, unknown>;
  }
  return metadataFromNote(row.note);
}

function firstText(...values: unknown[]): string {
  for (const value of values) {
    const candidate = text(value);
    if (candidate) return candidate;
  }
  return "";
}

function storeDisplayName(storeId: string): string {
  const normalized = storeId
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
  return STORE_NAMES[normalized] ?? storeId;
}

function storeSlug(storeId: string): string {
  return storeId
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function isActiveOnDate(
  validFrom: string | null,
  validTo: string | null,
  todayYmd: string,
): boolean {
  if (!validFrom && !validTo) return false;
  if (validFrom && validFrom > todayYmd) return false;
  if (validTo && validTo < todayYmd) return false;
  return true;
}

function safeHref(value: string, fallback: string): string {
  if (value.startsWith("/")) return value;
  return isHttpUrl(value) ? value : fallback;
}

export function buildHomeLeafletPreviews(
  imports: ImportRowLike[],
  offers: OfferRowLike[],
  todayYmd: string,
): HomeLeafletPreview[] {
  const offersByImport = new Map<string, OfferRowLike[]>();
  for (const offer of offers) {
    const id = importId(offer.import_id);
    if (!id) continue;
    const group = offersByImport.get(id) ?? [];
    group.push(offer);
    offersByImport.set(id, group);
  }

  const previews: HomeLeafletPreview[] = [];

  for (const row of imports) {
    const id = importId(row.id);
    if (!id) continue;

    const meta = metadataForImport(row);
    const relatedOffers = offersByImport.get(id) ?? [];
    const representative =
      relatedOffers.find((offer) => {
        const from = ymd(offer.valid_from);
        const to = ymd(offer.valid_to);
        return isActiveOnDate(from, to, todayYmd);
      }) ?? relatedOffers[0];

    const validFrom = ymd(meta.valid_from) ?? ymd(representative?.valid_from);
    const validTo = ymd(meta.valid_to) ?? ymd(representative?.valid_to);
    if (!isActiveOnDate(validFrom, validTo, todayYmd)) continue;

    const storeId = firstText(
      meta.store_id,
      meta.store,
      representative?.store_id,
    );
    if (!storeId) continue;

    const sourceUrl = firstText(
      meta.leaflet_url,
      meta.source_url,
      row.source_url,
      representative?.source_url,
    );
    const explicitCover = firstText(
      meta.cover_url,
      meta.leaflet_cover_url,
      meta.preview_url,
    );
    const coverUrl = isHttpUrl(explicitCover)
      ? explicitCover
      : looksLikeImageUrl(sourceUrl)
        ? sourceUrl
        : "";
    if (!coverUrl) continue;

    const fallbackHref = `/obchody/${storeSlug(storeId)}`;
    const href = safeHref(sourceUrl, fallbackHref);
    const storeName = storeDisplayName(storeId);
    const title = firstText(meta.title, meta.leaflet_title) || `${storeName} akční leták`;

    previews.push({
      id,
      storeId,
      storeName,
      title,
      validFrom,
      validTo,
      coverUrl,
      href,
      createdAt: text(row.created_at) || null,
    });
  }

  previews.sort((a, b) => {
    const byFrom = (b.validFrom ?? "").localeCompare(a.validFrom ?? "");
    if (byFrom !== 0) return byFrom;
    return (b.createdAt ?? "").localeCompare(a.createdAt ?? "");
  });

  return previews.slice(0, 8);
}

async function fetchImports(): Promise<ImportRowLike[]> {
  const supabase = getSupabase();
  const legacy = await supabase
    .from("imports")
    .select("id,created_at,source,meta")
    .order("created_at", { ascending: false })
    .limit(40);
  if (!legacy.error) return (legacy.data ?? []) as ImportRowLike[];

  const alternate = await supabase
    .from("imports")
    .select("id,created_at,source_type,source_url,note")
    .order("created_at", { ascending: false })
    .limit(40);
  if (alternate.error) {
    console.warn("[home-leaflets] imports unavailable:", alternate.error.message);
    return [];
  }
  return (alternate.data ?? []) as ImportRowLike[];
}

export async function fetchHomeLeafletPreviews(): Promise<HomeLeafletPreview[]> {
  if (!isSupabaseConfigured()) return [];

  try {
    const imports = await fetchImports();
    const ids = imports.map((row) => importId(row.id)).filter(Boolean);
    if (ids.length === 0) return [];

    const supabase = getSupabase();
    const offers = await supabase
      .from("offers_raw")
      .select("import_id,store_id,valid_from,valid_to,source_url")
      .in("import_id", ids)
      .limit(800);

    if (offers.error) {
      console.warn("[home-leaflets] offers unavailable:", offers.error.message);
      return [];
    }

    const today = new Date().toISOString().slice(0, 10);
    return buildHomeLeafletPreviews(
      imports,
      (offers.data ?? []) as OfferRowLike[],
      today,
    );
  } catch (error) {
    console.warn(
      "[home-leaflets] preview load failed:",
      error instanceof Error ? error.message : "unknown error",
    );
    return [];
  }
}
