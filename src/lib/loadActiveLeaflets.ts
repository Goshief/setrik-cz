import {
  ACTIVE_LEAFLET_READ_LIMIT,
  ACTIVE_LEAFLETS_REVALIDATE_SECONDS,
  type ActiveLeaflet,
  type ActiveLeafletDocument,
  isLeafletDocumentId,
  resolveActiveLeaflets,
  toPublicActiveLeaflet,
} from "@/lib/activeLeaflet";
import { todayYmdInPrague } from "@/lib/pragueDate";
import {
  getSupabaseAnonOrPublishableKeyFromEnv,
  getSupabaseServiceRoleKeyFromEnv,
  getSupabaseUrlFromEnv,
} from "@/lib/supabaseEnv";

export const ACTIVE_LEAFLETS_RPC_PATH = "/rest/v1/rpc/get_active_leaflet_documents";
export const ACTIVE_LEAFLET_RPC_PATH = "/rest/v1/rpc/get_active_leaflet_document";
export const ACTIVE_LEAFLET_OFFERS_RPC_PATH =
  "/rest/v1/rpc/get_active_offers_for_leaflet";

const PUBLIC_READ_TIMEOUT_MS = 20_000;
const LEAFLET_DOCUMENT_SELECT = [
  "id",
  "retailer_id",
  "source_url",
  "internal_leaflet_key",
  "valid_from",
  "valid_to",
  "created_at",
  "storage_bucket",
  "storage_path",
  "page_count",
  "filename",
  "processing_status",
].join(",");

export type ActiveLeafletsLoadResult =
  | { kind: "ok"; documents: ActiveLeafletDocument[]; leaflets: ActiveLeaflet[] }
  | { kind: "unavailable"; error: string };

function authHeaders(key: string): HeadersInit {
  return {
    accept: "application/json",
    apikey: key,
    authorization: `Bearer ${key}`,
  };
}

async function readJson(response: Response): Promise<unknown> {
  return response.json().catch(() => null);
}

function isMissingRpc(status: number, body: unknown): boolean {
  if (status !== 404) return false;
  const message =
    typeof body === "object" && body != null
      ? String((body as { message?: unknown }).message ?? "")
      : String(body ?? "");
  return /could not find the function/i.test(message) || /pgrst202/i.test(message);
}

export function buildActiveLeafletsRpcUrl(supabaseUrl: string): URL {
  const endpoint = new URL(ACTIVE_LEAFLETS_RPC_PATH, supabaseUrl);
  endpoint.searchParams.set("select", LEAFLET_DOCUMENT_SELECT);
  endpoint.searchParams.set("limit", String(ACTIVE_LEAFLET_READ_LIMIT));
  return endpoint;
}

async function fetchWithTimeout(
  url: URL,
  headers: HeadersInit,
  method: "GET" | "POST" = "GET",
  body?: string,
): Promise<Response> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), PUBLIC_READ_TIMEOUT_MS);
  try {
    return await fetch(url, {
      method,
      headers: {
        ...headers,
        ...(body ? { "content-type": "application/json" } : {}),
      },
      body,
      signal: controller.signal,
      next: { revalidate: ACTIVE_LEAFLETS_REVALIDATE_SECONDS },
    } as RequestInit);
  } finally {
    clearTimeout(timeout);
  }
}

async function fetchViaRpc(
  supabaseUrl: string,
  publishableKey: string,
): Promise<{ rows: unknown[]; missing: boolean }> {
  const response = await fetchWithTimeout(
    buildActiveLeafletsRpcUrl(supabaseUrl),
    authHeaders(publishableKey),
  );
  const payload = await readJson(response);
  if (response.ok) {
    return { rows: Array.isArray(payload) ? payload : [], missing: false };
  }
  if (isMissingRpc(response.status, payload)) {
    return { rows: [], missing: true };
  }
  const detail =
    typeof payload === "object" && payload != null
      ? String((payload as { message?: unknown }).message ?? "")
      : "";
  throw new Error(
    `Letáky nelze načíst (HTTP ${response.status})${detail ? `: ${detail.slice(0, 240)}` : ""}`,
  );
}

async function fetchDocumentViaRpc(
  supabaseUrl: string,
  publishableKey: string,
  id: string,
): Promise<{ row: unknown | null; missing: boolean }> {
  const endpoint = new URL(ACTIVE_LEAFLET_RPC_PATH, supabaseUrl);
  const response = await fetchWithTimeout(
    endpoint,
    authHeaders(publishableKey),
    "POST",
    JSON.stringify({ p_id: id }),
  );
  const payload = await readJson(response);
  if (isMissingRpc(response.status, payload)) {
    return { row: null, missing: true };
  }
  if (!response.ok) {
    throw new Error(`Leták ${id} nelze načíst (HTTP ${response.status})`);
  }
  if (Array.isArray(payload)) return { row: payload[0] ?? null, missing: false };
  return { row: payload, missing: false };
}

async function fetchViaServiceRole(
  supabaseUrl: string,
  serviceRoleKey: string,
  todayYmd: string,
  id?: string,
): Promise<unknown[]> {
  const endpoint = new URL("/rest/v1/leaflet_documents", supabaseUrl);
  endpoint.searchParams.set("select", LEAFLET_DOCUMENT_SELECT);
  endpoint.searchParams.set("valid_from", `lte.${todayYmd}`);
  endpoint.searchParams.set("valid_to", `gte.${todayYmd}`);
  endpoint.searchParams.set("limit", String(ACTIVE_LEAFLET_READ_LIMIT));
  if (id) endpoint.searchParams.set("id", `eq.${id}`);

  const response = await fetchWithTimeout(
    endpoint,
    authHeaders(serviceRoleKey),
  );
  const payload = await readJson(response);
  if (!response.ok) {
    const message =
      typeof payload === "object" && payload != null
        ? String((payload as { message?: unknown }).message ?? "")
        : "";
    throw new Error(
      `leaflet_documents nelze načíst (HTTP ${response.status})${message ? `: ${message.slice(0, 240)}` : ""}`,
    );
  }
  return Array.isArray(payload) ? payload : [];
}

function toResult(
  rows: unknown[],
  todayYmd: string,
): Extract<ActiveLeafletsLoadResult, { kind: "ok" }> {
  const documents = resolveActiveLeaflets(rows, todayYmd);
  return {
    kind: "ok",
    documents,
    leaflets: documents.map(toPublicActiveLeaflet),
  };
}

async function withDevLeafletsIfEmpty(
  result: ActiveLeafletsLoadResult,
): Promise<ActiveLeafletsLoadResult> {
  if (process.env.NODE_ENV !== "development") return result;
  if (result.kind === "ok" && result.leaflets.length > 0) return result;
  const { buildDevLeafletLoadResult } = await import("./devLeafletFixtures");
  return buildDevLeafletLoadResult();
}

export async function loadActiveLeaflets(
  todayYmd = todayYmdInPrague(),
): Promise<ActiveLeafletsLoadResult> {
  const supabaseUrl = getSupabaseUrlFromEnv();
  const publishableKey = getSupabaseAnonOrPublishableKeyFromEnv();
  if (!supabaseUrl || !publishableKey) {
    return withDevLeafletsIfEmpty({
      kind: "unavailable",
      error: "Chybí veřejná konfigurace Supabase.",
    });
  }

  try {
    const rpc = await fetchViaRpc(supabaseUrl, publishableKey);
    if (!rpc.missing) return withDevLeafletsIfEmpty(toResult(rpc.rows, todayYmd));

    const serviceRoleKey = getSupabaseServiceRoleKeyFromEnv();
    if (!serviceRoleKey) {
      return withDevLeafletsIfEmpty({
        kind: "unavailable",
        error: "RPC get_active_leaflet_documents ještě není nasazené.",
      });
    }
    const rows = await fetchViaServiceRole(supabaseUrl, serviceRoleKey, todayYmd);
    return withDevLeafletsIfEmpty(toResult(rows, todayYmd));
  } catch (error) {
    const message = error instanceof Error ? error.message : "unknown_error";
    console.error("[letaky] active leaflets load failed", message);
    return withDevLeafletsIfEmpty({ kind: "unavailable", error: message });
  }
}

export async function loadActiveLeafletById(
  id: string,
  todayYmd = todayYmdInPrague(),
): Promise<
  | { kind: "ok"; document: ActiveLeafletDocument; leaflet: ActiveLeaflet }
  | { kind: "not_found" }
  | { kind: "unavailable"; error: string }
> {
  if (!isLeafletDocumentId(id)) return { kind: "not_found" };
  if (process.env.NODE_ENV === "development") {
    const { getDevLeafletById } = await import("./devLeafletFixtures");
    const fixture = getDevLeafletById(id);
    if (fixture) return fixture;
  }
  const supabaseUrl = getSupabaseUrlFromEnv();
  const publishableKey = getSupabaseAnonOrPublishableKeyFromEnv();
  if (!supabaseUrl || !publishableKey) {
    return { kind: "unavailable", error: "Chybí veřejná konfigurace Supabase." };
  }

  try {
    const rpc = await fetchDocumentViaRpc(supabaseUrl, publishableKey, id);
    let rows: unknown[] = [];
    if (rpc.missing) {
      const serviceRoleKey = getSupabaseServiceRoleKeyFromEnv();
      if (!serviceRoleKey) {
        return {
          kind: "unavailable",
          error: "RPC get_active_leaflet_document ještě není nasazené.",
        };
      }
      rows = await fetchViaServiceRole(
        supabaseUrl,
        serviceRoleKey,
        todayYmd,
        id,
      );
    } else if (rpc.row) {
      rows = [rpc.row];
    }

    const documents = resolveActiveLeaflets(rows, todayYmd);
    const document = documents.find((item) => item.id === id) ?? null;
    if (!document) return { kind: "not_found" };
    return {
      kind: "ok",
      document,
      leaflet: toPublicActiveLeaflet(document),
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "unknown_error";
    console.error("[letaky] leaflet detail load failed", message);
    return { kind: "unavailable", error: message };
  }
}

export async function loadActiveOffersForLeaflet(
  leafletId: string,
): Promise<unknown[]> {
  if (!isLeafletDocumentId(leafletId)) return [];
  const supabaseUrl = getSupabaseUrlFromEnv();
  const publishableKey = getSupabaseAnonOrPublishableKeyFromEnv();
  if (!supabaseUrl || !publishableKey) return [];

  const endpoint = new URL(ACTIVE_LEAFLET_OFFERS_RPC_PATH, supabaseUrl);
  endpoint.searchParams.set("limit", "24");
  try {
    const response = await fetchWithTimeout(
      endpoint,
      authHeaders(publishableKey),
      "POST",
      JSON.stringify({ p_leaflet_id: leafletId }),
    );
    const payload = await readJson(response);
    if (!response.ok) return [];
    return Array.isArray(payload) ? payload : [];
  } catch {
    return [];
  }
}
