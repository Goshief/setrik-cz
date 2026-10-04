import type { SupabaseClient } from "@supabase/supabase-js";
import {
  parseAlbertLeaflets,
  parseSchwarzOverview,
  type OfficialLeafletDraft,
} from "@/lib/officialLeafletCatalog";

const SCHWARZ_OVERVIEW = "https://endpoints.leaflets.schwarz/v4/overview";
const LIDL_OVERVIEW = `${SCHWARZ_OVERVIEW}?client_locale=lidl/cs-CZ&region_id=0`;
const KAUFLAND_OVERVIEW = `${SCHWARZ_OVERVIEW}?client_locale=kaufland/cs-CZ&store_id=1000`;
const ALBERT_LISTING = "https://www.albert.cz/aktualni-letaky";

async function readSchwarz(
  fetchImpl: typeof fetch,
  retailerId: "lidl" | "kaufland",
  url: string,
  todayYmd: string,
): Promise<OfficialLeafletDraft[]> {
  try {
    return parseSchwarzOverview(retailerId, JSON.parse(await readText(fetchImpl, url)) as unknown, todayYmd);
  } catch (error) {
    console.warn(`[letaky] ${retailerId} overview unavailable:`, error instanceof Error ? error.message : "unknown");
    return [];
  }
}

async function readAlbert(fetchImpl: typeof fetch, todayYmd: string): Promise<OfficialLeafletDraft[]> {
  try {
    return parseAlbertLeaflets(await readText(fetchImpl, ALBERT_LISTING), todayYmd);
  } catch (error) {
    console.warn("[letaky] Albert listing unavailable:", error instanceof Error ? error.message : "unknown");
    return [];
  }
}

async function readText(fetchImpl: typeof fetch, url: string): Promise<string> {
  const response = await fetchImpl(url, {
    headers: { accept: "text/html,application/json", "user-agent": "SetrikLeafletCatalog/1.0" },
    signal: AbortSignal.timeout(8000),
    redirect: "follow",
  });
  if (!response.ok) throw new Error(`leaflet_source_http_${response.status}`);
  return response.text();
}

export async function syncOfficialLeaflets(options: {
  todayYmd: string;
  missingRetailers: string[];
  client: SupabaseClient;
  fetchImpl?: typeof fetch;
}): Promise<number> {
  const fetchImpl = options.fetchImpl ?? fetch;
  const missing = new Set(options.missingRetailers);
  const jobs: Array<Promise<OfficialLeafletDraft[]>> = [];
  if (missing.has("lidl")) jobs.push(readSchwarz(fetchImpl, "lidl", LIDL_OVERVIEW, options.todayYmd));
  if (missing.has("kaufland")) jobs.push(readSchwarz(fetchImpl, "kaufland", KAUFLAND_OVERVIEW, options.todayYmd));
  if (missing.has("albert")) jobs.push(readAlbert(fetchImpl, options.todayYmd));
  const drafts = (await Promise.all(jobs)).flat();
  if (drafts.length === 0) return 0;

  const rows = drafts.map((draft) => ({
    retailer_id: draft.retailerId,
    storage_bucket: "leaflet-intake",
    storage_path: draft.storagePath,
    filename: draft.filename,
    source_url: draft.sourceUrl,
    internal_leaflet_key: draft.internalLeafletKey,
    valid_from: draft.validFrom,
    valid_to: draft.validTo,
    cover_storage_path: draft.coverUrl,
    processing_status: "downloaded",
    notification_status: "disabled",
  }));
  const { error } = await options.client.from("leaflet_documents").upsert(rows, {
    onConflict: "internal_leaflet_key",
    ignoreDuplicates: true,
  });
  if (error) throw new Error(error.message);
  return rows.length;
}
