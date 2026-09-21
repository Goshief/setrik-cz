import type { Metadata } from "next";
import Link from "next/link";
import { isInternalTestStoreId } from "@/lib/offerInternalTestFilter";
import { RETAILER_BRANDING } from "@/lib/retailerBranding";
import { formatStoreDisplayName } from "@/lib/storeDisplayName";
import { assertSupabaseServiceRoleJwt } from "@/lib/supabaseAdmin";
import {
  getSupabaseServiceRoleKeyFromEnv,
  getSupabaseUrlFromEnv,
} from "@/lib/supabaseEnv";

export const revalidate = 3600;

export const metadata: Metadata = {
  title: "Obchody v aktuálních nabídkách | Šetřík",
  description: "Řetězce, pro které má Šetřík právě publikovatelné aktivní nabídky.",
  alternates: { canonical: "/obchody" },
};

type StoreFacet = { value: string; label: string };

function fallbackStoreFacets(): StoreFacet[] {
  return Object.values(RETAILER_BRANDING)
    .map((retailer) => ({ value: retailer.retailerId, label: retailer.label }))
    .filter((store) => store.value && !isInternalTestStoreId(store.value))
    .sort((a, b) => a.label.localeCompare(b.label, "cs"));
}

async function loadStoreFacets(): Promise<StoreFacet[]> {
  const fallback = fallbackStoreFacets();

  // Keep public navigation usable while the database is recovering. This mirrors
  // the existing Supabase read-shedding policy: reads are restored explicitly by
  // setting SUPABASE_SHED_RECOVERY_READS=0 after DB health is stable.
  if (process.env.SUPABASE_SHED_RECOVERY_READS !== "0") return fallback;

  const supabaseUrl = getSupabaseUrlFromEnv();
  const serviceRoleKey = getSupabaseServiceRoleKeyFromEnv();
  if (!supabaseUrl || !serviceRoleKey) return fallback;

  assertSupabaseServiceRoleJwt(serviceRoleKey);
  const endpoint = new URL("/rest/v1/offers_visible", supabaseUrl);
  endpoint.searchParams.set("select", "store_id");
  endpoint.searchParams.set("is_active_today", "eq.true");
  endpoint.searchParams.set("limit", "300");

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 3_000);
  try {
    const response = await fetch(endpoint, {
      headers: { accept: "application/json", apikey: serviceRoleKey, Authorization: `Bearer ${serviceRoleKey}` },
      next: { revalidate: 3600 },
      signal: controller.signal,
    });
    if (!response.ok) {
      console.error("[obchody] store facets HTTP", response.status);
      return fallback;
    }
    const rows = (await response.json()) as Array<{ store_id?: unknown }>;
    const stores = new Map<string, string>();
    for (const row of rows) {
      const value = String(row.store_id ?? "").trim();
      if (!value || isInternalTestStoreId(value)) continue;
      stores.set(value, formatStoreDisplayName(value));
    }
    const activeStores = [...stores.entries()]
      .map(([value, label]) => ({ value, label }))
      .sort((a, b) => a.label.localeCompare(b.label, "cs"));
    return activeStores.length ? activeStores : fallback;
  } catch (error) {
    console.error("[obchody] store facets load failed", error);
    return fallback;
  } finally {
    clearTimeout(timeout);
  }
}

export default async function ObchodyPage() {
  const stores = await loadStoreFacets();

  return (
    <main style={{ maxWidth: 1180, margin: "0 auto", padding: "32px 16px 64px" }}>
      <header style={{ marginBottom: 28 }}>
        <p style={{ margin: 0, opacity: 0.65 }}>Obchody podporované Šetříkem</p>
        <h1 style={{ margin: "6px 0 10px" }}>Obchody v nabídkách Šetříku</h1>
        <p>Po obnovení plného databázového provozu se seznam automaticky zpřesní na řetězce s právě aktivní nabídkou.</p>
      </header>
      {stores.length ? (
        <section aria-label="Obchody" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))", gap: 14 }}>
          {stores.map((store) => (
            <article
              key={store.value}
              style={{ padding: 18, border: "1px solid rgba(0,0,0,.12)", borderRadius: 16 }}
            >
              <strong>{store.label}</strong>
              <span style={{ display: "block", marginTop: 6, opacity: 0.65 }}>
                Pobočky, vzdálenost a nabídky
              </span>
              <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginTop: 12 }}>
                <Link href={`/obchody/${encodeURIComponent(store.value)}`}>
                  Detail řetězce →
                </Link>
                <Link href={`/akce?store=${encodeURIComponent(store.value)}`}>
                  Všechny nabídky
                </Link>
              </div>
            </article>
          ))}
        </section>
      ) : (
        <p>Teď nemáme žádný podporovaný řetězec.</p>
      )}
    </main>
  );
}
