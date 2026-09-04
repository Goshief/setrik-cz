"use client";

import { useCallback, useEffect, useState } from "react";

type Product = {
  id: string;
  name: string;
  brand: string | null;
  quantity_value: number | string | null;
  quantity_unit: string | null;
  score?: number | null;
};

type ReviewItem = {
  offer: {
    id: string | number;
    store_id: string;
    extracted_name: string | null;
    image_url: string | null;
    product_family_key: string | null;
  };
  risk: string | null;
  reason: string | null;
  createdAt: string | null;
  decision: {
    product_id: string | null;
    score: number | string | null;
    margin: number | string | null;
    status: string;
  } | null;
  candidates: Product[];
};

function productLabel(product: Product) {
  return [product.name, product.brand, product.quantity_value && product.quantity_unit ? `${product.quantity_value} ${product.quantity_unit}` : null]
    .filter(Boolean)
    .join(" · ");
}

function percent(value: number | string | null | undefined) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? `${Math.round(parsed * 100)} %` : "—";
}

export function ProductMatchReviewQueue() {
  const [items, setItems] = useState<ReviewItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyOffer, setBusyOffer] = useState<string | null>(null);
  const [queryByOffer, setQueryByOffer] = useState<Record<string, string>>({});
  const [searchByOffer, setSearchByOffer] = useState<Record<string, Product[]>>({});

  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch("/api/admin/product-match-review", { cache: "no-store" });
      const payload = (await response.json()) as { ok?: boolean; items?: ReviewItem[]; error?: string };
      if (!response.ok || !payload.ok) throw new Error(payload.error ?? "Nepodařilo se načíst review queue.");
      setItems(payload.items ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  async function resolve(offerId: string | number, action: string, productId?: string) {
    const key = String(offerId);
    setBusyOffer(key);
    setError(null);
    try {
      const response = await fetch("/api/admin/product-match-review", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ offerId, action, productId: productId ?? null }),
      });
      const payload = (await response.json()) as { ok?: boolean; error?: string };
      if (!response.ok || !payload.ok) throw new Error(payload.error ?? "Uložení rozhodnutí selhalo.");
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusyOffer(null);
    }
  }

  async function searchProducts(offerId: string | number) {
    const key = String(offerId);
    const q = (queryByOffer[key] ?? "").trim();
    if (!q) return;
    setBusyOffer(key);
    setError(null);
    try {
      const response = await fetch(`/api/admin/product-match-review?q=${encodeURIComponent(q)}`, { cache: "no-store" });
      const payload = (await response.json()) as { ok?: boolean; products?: Product[]; error?: string };
      if (!response.ok || !payload.ok) throw new Error(payload.error ?? "Hledání produktu selhalo.");
      setSearchByOffer((prev) => ({ ...prev, [key]: payload.products ?? [] }));
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusyOffer(null);
    }
  }

  if (loading) return <p>Načítám nejisté shody…</p>;

  return (
    <section style={{ display: "grid", gap: 16 }} data-testid="product-match-review-queue">
      {error ? <p style={{ color: "#b42318", margin: 0 }}>{error}</p> : null}
      <div style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "center" }}>
        <strong>Otevřené případy: {items.length}</strong>
        <button type="button" onClick={() => void reload()}>Obnovit</button>
      </div>
      {!items.length ? <p>Žádné nejisté product matching případy nečekají na kontrolu.</p> : null}
      {items.map((item) => {
        const key = String(item.offer.id);
        const busy = busyOffer === key;
        const suggested = item.candidates[0];
        return (
          <article
            key={key}
            style={{ border: "1px solid #d0d5dd", borderRadius: 12, padding: 16, display: "grid", gap: 12 }}
          >
            <header style={{ display: "flex", justifyContent: "space-between", gap: 16, alignItems: "start" }}>
              <div>
                <div style={{ fontSize: 13, color: "#667085" }}>{item.offer.store_id} · nabídka #{key}</div>
                <h2 style={{ margin: "4px 0 0", fontSize: 20 }}>{item.offer.extracted_name ?? "Bez názvu"}</h2>
              </div>
              <span style={{ fontSize: 13, fontWeight: 700 }}>Riziko: {item.risk ?? "—"}</span>
            </header>
            <p style={{ margin: 0, color: "#475467" }}>{item.reason ?? "Matcher vyžaduje lidskou kontrolu."}</p>
            <p style={{ margin: 0, fontSize: 13 }}>
              Skóre: <strong>{percent(item.decision?.score)}</strong> · odstup: <strong>{percent(item.decision?.margin)}</strong>
            </p>

            <div style={{ display: "grid", gap: 8 }}>
              <strong>Navržení kandidáti</strong>
              {item.candidates.map((product, index) => (
                <div key={product.id} style={{ display: "flex", gap: 12, justifyContent: "space-between", alignItems: "center", borderTop: "1px solid #eaecf0", paddingTop: 8 }}>
                  <span>{productLabel(product)} {product.score != null ? `(${percent(product.score)})` : ""}</span>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void resolve(item.offer.id, index === 0 ? "approve_candidate" : "select_product", product.id)}
                  >
                    {index === 0 ? "Potvrdit" : "Vybrat"}
                  </button>
                </div>
              ))}
              {!item.candidates.length ? <span>Matcher neposlal žádného použitelného kandidáta.</span> : null}
            </div>

            <div style={{ display: "grid", gap: 8 }}>
              <strong>Vybrat jiný canonical produkt</strong>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <input
                  value={queryByOffer[key] ?? ""}
                  onChange={(event) => setQueryByOffer((prev) => ({ ...prev, [key]: event.target.value }))}
                  placeholder="Název produktu"
                  aria-label={`Hledat produkt pro nabídku ${key}`}
                />
                <button type="button" disabled={busy} onClick={() => void searchProducts(item.offer.id)}>Hledat</button>
              </div>
              {(searchByOffer[key] ?? []).map((product) => (
                <div key={product.id} style={{ display: "flex", justifyContent: "space-between", gap: 12 }}>
                  <span>{productLabel(product)}</span>
                  <button type="button" disabled={busy} onClick={() => void resolve(item.offer.id, "select_product", product.id)}>
                    Použít tento produkt
                  </button>
                </div>
              ))}
            </div>

            <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
              {suggested ? <span style={{ marginRight: "auto", fontSize: 13, color: "#667085" }}>Top návrh: {suggested.name}</span> : null}
              <button type="button" disabled={busy} onClick={() => void resolve(item.offer.id, "reject_match")}>Odmítnout shodu</button>
            </div>
          </article>
        );
      })}
    </section>
  );
}
