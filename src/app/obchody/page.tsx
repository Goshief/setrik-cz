import type { Metadata } from "next";
import Link from "next/link";
import { isInternalTestStoreId } from "@/lib/offerInternalTestFilter";
import { formatStoreDisplayName } from "@/lib/storeDisplayName";
import {
  getSupabaseAnonOrPublishableKeyFromEnv,
  getSupabaseUrlFromEnv,
} from "@/lib/supabaseEnv";

export const revalidate = 3600;

export const metadata: Metadata = {
  title: "Obchody v aktuálních nabídkách | Šetřík",
  description: "Řetězce, pro které má Šetřík právě publikovatelné aktivní nabídky.",
  alternates: { canonical: "/obchody" },
};

type StoreFacet = { value: string; label: string };

async function loadStoreFacets(): Promise<StoreFacet[] | null> {
  const supabaseUrl = getSupabaseUrlFromEnv();
  const publishableKey = getSupabaseAnonOrPublishableKeyFromEnv();
  if (!supabaseUrl || !publishableKey) return null;

  const endpoint = new URL("/rest/v1/offers_visible", supabaseUrl);
  endpoint.searchParams.set("select", "store_id");
  endpoint.searchParams.set("is_active_today", "eq.true");
  endpoint.searchParams.set("limit", "300");

  try {
    const response = await Promise.race([
      fetch(endpoint, {
        headers: { accept: "application/json", apikey: publishableKey },
        next: { revalidate: 3600 },
        signal: AbortSignal.timeout(3_000),
      }),
      new Promise<never>((_, reject) => {
        setTimeout(() => reject(new Error("store_facets_timeout")), 3_000);
      }),
    ]);
    if (!response.ok) {
      console.error("[obchody] store facets HTTP", response.status);
      return null;
    }
    const rows = (await response.json()) as Array<{ store_id?: unknown }>;
    const stores = new Map<string, string>();
    for (const row of rows) {
      const value = String(row.store_id ?? "").trim();
      if (!value || isInternalTestStoreId(value)) continue;
      stores.set(value, formatStoreDisplayName(value));
    }
    return [...stores.entries()]
      .map(([value, label]) => ({ value, label }))
      .sort((a, b) => a.label.localeCompare(b.label, "cs"));
  } catch (error) {
    console.error("[obchody] store facets load failed", error);
    return null;
  }
}

export default async function ObchodyPage() {
  const stores = await loadStoreFacets();

  if (!stores) {
    return (
      <main style={{ maxWidth: 760, margin: "0 auto", padding: "48px 16px" }}>
        <h1>Obchody teď nelze načíst</h1>
        <p>Zkuste to prosím znovu. Nabídky můžete dál otevřít na stránce Akce.</p>
        <Link href="/akce">Přejít na Akce</Link>
      </main>
    );
  }

  return (
    <main style={{ maxWidth: 1180, margin: "0 auto", padding: "32px 16px 64px" }}>
      <header style={{ marginBottom: 28 }}>
        <p style={{ margin: 0, opacity: 0.65 }}>Aktuální veřejná data</p>
        <h1 style={{ margin: "6px 0 10px" }}>Obchody v nabídkách Šetříku</h1>
        <p>Ukazujeme pouze řetězce, které mají právě publikovatelnou aktivní nabídku.</p>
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
        <p>Teď nemáme žádný řetězec s publikovatelnou aktivní nabídkou.</p>
      )}
    </main>
  );
}
