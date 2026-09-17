import type { StoreBranchRow } from "@/lib/storeBranches";
import {
  getSupabaseAnonOrPublishableKeyFromEnv,
  getSupabaseUrlFromEnv,
} from "@/lib/supabaseEnv";
import {
  findRecoveryStoreBranch,
  recoveryStoreBranches,
} from "@/lib/recoveryCatalogRuntime";

const STORE_BRANCH_SELECT =
  "id,retailer_id,branch_name,address_line,city,postal_code,latitude,longitude,is_active";

export function formatBranchAddress(branch: StoreBranchRow): string {
  return [branch.address_line, branch.postal_code, branch.city]
    .map((value) => String(value ?? "").trim())
    .filter(Boolean)
    .join(", ");
}

async function fetchPublicStoreBranches(
  configure: (endpoint: URL) => void,
): Promise<StoreBranchRow[]> {
  const supabaseUrl = getSupabaseUrlFromEnv();
  const publishableKey = getSupabaseAnonOrPublishableKeyFromEnv();
  if (!supabaseUrl || !publishableKey) {
    throw new Error("Chybí veřejná konfigurace Supabase.");
  }

  const endpoint = new URL("/rest/v1/store_branches", supabaseUrl);
  endpoint.searchParams.set("select", STORE_BRANCH_SELECT);
  endpoint.searchParams.set("is_active", "eq.true");
  configure(endpoint);

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12_000);
  try {
    const response = await fetch(endpoint, {
      headers: { accept: "application/json", apikey: publishableKey },
      cache: "no-store",
      signal: controller.signal,
    });
    if (!response.ok) {
      const detail = await response.text().catch(() => "");
      throw new Error(
        `Pobočky nelze načíst (HTTP ${response.status})${detail ? `: ${detail.slice(0, 240)}` : ""}`,
      );
    }
    const rows = (await response.json()) as StoreBranchRow[];
    return Array.isArray(rows) ? rows : [];
  } finally {
    clearTimeout(timeout);
  }
}

export async function loadActiveStoreBranches(
  retailerId?: string,
): Promise<StoreBranchRow[]> {
  try {
    const rows = await fetchPublicStoreBranches((endpoint) => {
      endpoint.searchParams.set("order", "city.asc,branch_name.asc");
      if (retailerId) endpoint.searchParams.set("retailer_id", `eq.${retailerId}`);
    });
    if (rows.length > 0) return rows;
  } catch (error) {
    console.warn(
      "[storeDirectory] public store_branches unreadable; using bundled recovery branches",
      error instanceof Error ? error.message : error,
    );
  }
  return recoveryStoreBranches(retailerId);
}

export async function loadActiveStoreBranch(
  retailerId: string,
  branchId: string,
): Promise<StoreBranchRow | null> {
  try {
    const rows = await fetchPublicStoreBranches((endpoint) => {
      endpoint.searchParams.set("retailer_id", `eq.${retailerId}`);
      endpoint.searchParams.set("id", `eq.${branchId}`);
      endpoint.searchParams.set("limit", "1");
    });
    if (rows[0]) return rows[0];
  } catch (error) {
    console.warn(
      "[storeDirectory] public store_branch unreadable; using bundled recovery branch",
      error instanceof Error ? error.message : error,
    );
  }
  return findRecoveryStoreBranch(retailerId, branchId);
}
