"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { MissingLeafletPhotos } from "@/components/admin/MissingLeafletPhotos";

type ImageStatus = "missing" | "suspicious" | "ok" | "manual";
type FilterMode = "all" | "missing" | "suspicious" | "homepage" | "manual";
type SaveScope = "offer" | "entity" | "product_type";

type ImageOffer = {
  offerId: string;
  title: string;
  store: string;
  storeId: string;
  entityKey: string | null;
  productTypeKey: string | null;
  category: string | null;
  subcategory: string | null;
  imageUrl: string | null;
  status: ImageStatus;
  featured: boolean;
};

type ImageCandidate = {
  id: string;
  imageUrl: string;
  storageKey: string;
  label: string;
  readableName?: string;
  canonicalType?: string;
  aliases?: string[];
  searchKeywords?: string[];
  altText: string;
  source: string;
  score: number;
  recommended: boolean;
};

type MetaPayload = {
  stores: Array<{ id: string; label: string }>;
  categories: string[];
  counts: {
    missingApprox: number;
    suspiciousApprox: number;
    homepageWithoutImageApprox: number;
    manualOverrideRows: number;
  };
};

function normalize(value: unknown): string {
  return String(value ?? "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[_-]+/g, " ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");
}

function offerSearchSeed(offer: ImageOffer | null): string {
  if (!offer) return "";
  return [
    offer.title,
    normalize(offer.title),
    offer.entityKey,
    offer.category,
    offer.subcategory,
    offer.productTypeKey,
  ]
    .filter(Boolean)
    .join(" ");
}

function candidateText(candidate: ImageCandidate): string {
  return [
    candidate.storageKey,
    candidate.label,
    candidate.readableName,
    candidate.canonicalType,
    ...(candidate.aliases ?? []),
    ...(candidate.searchKeywords ?? []),
  ]
    .filter(Boolean)
    .join(" ");
}

function filterCandidates(candidates: ImageCandidate[], query: string): ImageCandidate[] {
  const q = normalize(query);
  const sorted = [...candidates].sort(
    (a, b) =>
      Number(b.recommended) - Number(a.recommended) ||
      b.score - a.score ||
      (a.readableName ?? a.label).localeCompare(b.readableName ?? b.label, "cs"),
  );
  if (!q) return sorted;

  const exact = sorted.filter((candidate) => normalize(candidateText(candidate)).includes(q));
  if (exact.length > 0) return exact;

  const terms = q.split(" ").filter((term) => term.length > 2);
  const broad = sorted.filter((candidate) => {
    const haystack = normalize(candidateText(candidate));
    return terms.some((term) => haystack.includes(term));
  });
  return broad.length > 0 ? broad : sorted;
}

function statusLabel(status: ImageStatus): string {
  if (status === "missing") return "chybí";
  if (status === "suspicious") return "podezřelý";
  if (status === "manual") return "ručně upravený";
  return "automaticky";
}

function statusColor(status: ImageStatus): string {
  if (status === "missing") return "#dc2626";
  if (status === "suspicious") return "#f97316";
  if (status === "manual") return "#2563eb";
  return "#16a34a";
}

export function AdminImagesClient() {
  const [meta, setMeta] = useState<MetaPayload | null>(null);
  const [offers, setOffers] = useState<ImageOffer[]>([]);
  const [selectedOfferId, setSelectedOfferId] = useState<string>("");
  const [candidates, setCandidates] = useState<ImageCandidate[]>([]);
  const [selectedImageUrl, setSelectedImageUrl] = useState("");
  const [candidateQuery, setCandidateQuery] = useState("");
  const [manualUrl, setManualUrl] = useState("");
  const [altText, setAltText] = useState("");
  const [scope, setScope] = useState<SaveScope>("offer");
  const [q, setQ] = useState("");
  const [lockedOfferId, setLockedOfferId] = useState("");
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("offerId");
    if (id && /^\d+$/.test(id)) { setLockedOfferId(id); setQ(id); setSelectedOfferId(id); }
  }, []);
  const [filter, setFilter] = useState<FilterMode>("all");
  const [storeId, setStoreId] = useState("");
  const [category, setCategory] = useState("");
  const [loading, setLoading] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [status, setStatus] = useState<string | null>(null);

  const selectedOffer = lockedOfferId ? offers.find(offer => offer.offerId === lockedOfferId) ?? null : offers.find((offer) => offer.offerId === selectedOfferId) ?? offers[0] ?? null;
  const visibleCandidates = useMemo(
    () => filterCandidates(lockedOfferId ? candidates.filter(c => c.source === "product-types-storage") : candidates, candidateQuery),
    [candidateQuery, candidates, lockedOfferId],
  );

  const loadMeta = useCallback(async () => {
    const response = await fetch("/api/admin/images/meta", { credentials: "same-origin" });
    const payload = (await response.json()) as Partial<MetaPayload> & { error?: string };
    if (!response.ok || payload.error || !payload.stores || !payload.categories || !payload.counts) {
      throw new Error(payload.error ?? "Meta load failed");
    }
    setMeta({
      stores: payload.stores,
      categories: payload.categories,
      counts: payload.counts,
    });
  }, []);

  const loadOffers = useCallback(async () => {
    setLoading(true);
    setStatus(null);
    try {
      const params = new URLSearchParams();
      if (q.trim()) params.set("q", q.trim());
      if (filter !== "all") params.set("filter", filter);
      if (storeId) params.set("storeId", storeId);
      if (category) params.set("category", category);
      const response = await fetch(`/api/admin/images/offers?${params.toString()}`, {
        credentials: "same-origin",
      });
      const payload = (await response.json()) as { items?: ImageOffer[]; error?: string };
      if (!response.ok || payload.error) throw new Error(payload.error ?? "Offers load failed");
      const next = (payload.items ?? []).filter(offer => !lockedOfferId || offer.offerId === lockedOfferId);
      setOffers(next);
      setSelectedOfferId((current) =>
        current && next.some((offer) => offer.offerId === current)
          ? current
          : next[0]?.offerId ?? "",
      );
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Nepodarilo se nacist produkty.");
      setOffers([]);
    } finally {
      setLoading(false);
    }
  }, [category, filter, q, storeId, lockedOfferId]);

  const loadCandidates = useCallback(async (offer: ImageOffer | null) => {
    if (!offer) {
      setCandidates([]);
      return;
    }
    setDetailLoading(true);
    try {
      const response = await fetch(`/api/admin/image-picker?offerId=${encodeURIComponent(offer.offerId)}`, {
        credentials: "same-origin",
      });
      const payload = (await response.json()) as { items?: ImageCandidate[]; error?: string };
      if (!response.ok || payload.error) throw new Error(payload.error ?? "Candidates load failed");
      const items = payload.items ?? [];
      setCandidates(items);
      setCandidateQuery(offerSearchSeed(offer));
      const first = items.find((item) => item.recommended) ?? items[0] ?? null;
      setSelectedImageUrl(lockedOfferId ? "" : first?.imageUrl ?? "");
      setAltText(first?.altText ?? offer.title);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Nepodarilo se nacist kandidaty.");
      setCandidates([]);
      setCandidateQuery(offerSearchSeed(offer));
    } finally {
      setDetailLoading(false);
    }
  }, [lockedOfferId]);

  useEffect(() => {
    void loadMeta().catch((error) => setStatus(error instanceof Error ? error.message : "Meta load failed"));
  }, [loadMeta]);

  useEffect(() => {
    const id = window.setTimeout(() => void loadOffers(), 180);
    return () => window.clearTimeout(id);
  }, [loadOffers]);

  useEffect(() => {
    void loadCandidates(selectedOffer);
  }, [loadCandidates, selectedOffer]);

  async function saveOverride(hideImage = false) {
    if (!selectedOffer) return;
    if (lockedOfferId && !hideImage && (detailLoading || !candidates.some(c => c.source === "product-types-storage" && c.imageUrl === selectedImageUrl))) {
      setStatus("Vyberte odpovídající vlastní obrázek z galerie.");
      return;
    }
    const imageUrl = hideImage ? null : (lockedOfferId ? selectedImageUrl.trim() : manualUrl.trim() || selectedImageUrl.trim());
    if (!hideImage && !imageUrl) {
      setStatus("Vyber kandidát nebo zadej ruční URL.");
      return;
    }

    const body: Record<string, unknown> = {
      scope,
      imageUrl,
      imageAlt: altText.trim() || selectedOffer.title,
      hideImage,
      source: "admin_images_page",
    };
    if (scope === "offer") body.offerId = selectedOffer.offerId;
    if (scope === "entity") body.entityKey = selectedOffer.entityKey;
    if (scope === "product_type") body.productTypeKey = selectedOffer.productTypeKey;

    setStatus(null);
    const response = await fetch("/api/admin/images/override", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const payload = (await response.json()) as { error?: string };
    if (!response.ok) {
      setStatus(payload.error ?? "Uložení selhalo.");
      return;
    }
    setStatus(hideImage ? "Obrázek odebrán." : "Obrázek uložen.");
    await loadOffers();
  }

  async function revertOverride() {
    if (!selectedOffer) return;
    const params = new URLSearchParams({ scope });
    if (scope === "offer") params.set("offerId", selectedOffer.offerId);
    if (scope === "entity" && selectedOffer.entityKey) params.set("entityKey", selectedOffer.entityKey);
    if (scope === "product_type" && selectedOffer.productTypeKey) {
      params.set("productTypeKey", selectedOffer.productTypeKey);
    }
    const response = await fetch(`/api/admin/images/override?${params.toString()}`, {
      method: "DELETE",
      credentials: "same-origin",
    });
    const payload = (await response.json()) as { error?: string };
    if (!response.ok) {
      setStatus(payload.error ?? "Vrácení automatiky selhalo.");
      return;
    }
    setStatus("Automatický obrázek obnoven.");
    await loadOffers();
  }

  return (
    <div style={{ minHeight: "100vh", background: "#f8fafc", padding: 20 }}>
      <div style={{ maxWidth: 1500, margin: "0 auto", display: "grid", gap: 14 }}>
        <header style={{ display: "grid", gap: 10 }}>
          <h1 style={{ margin: 0 }}>Správa obrázků produktů</h1>
          <div style={{ display: "grid", gridTemplateColumns: "minmax(220px, 1fr) repeat(3, minmax(160px, 220px))", gap: 8 }}>
            <input
              value={q}
              onChange={(event) => { setLockedOfferId(""); setQ(event.target.value); }}
              placeholder="Hledat produkt, značku, obchod, offer_id..."
              style={{ padding: 10, border: "1px solid #cbd5e1", borderRadius: 8 }}
            />
            <select value={filter} onChange={(event) => setFilter(event.target.value as FilterMode)}>
              <option value="all">Vše</option>
              <option value="missing">Chybějící obrázek</option>
              <option value="suspicious">Podezřelý obrázek</option>
              <option value="homepage">Jen homepage</option>
              <option value="manual">Ručně upravené</option>
            </select>
            <select value={storeId} onChange={(event) => setStoreId(event.target.value)}>
              <option value="">Všechny obchody</option>
              {meta?.stores.map((store) => (
                <option key={store.id} value={store.id}>{store.label}</option>
              ))}
            </select>
            <select value={category} onChange={(event) => setCategory(event.target.value)}>
              <option value="">Všechny kategorie</option>
              {meta?.categories.map((item) => (
                <option key={item} value={item}>{item}</option>
              ))}
            </select>
          </div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <Metric label="Chybějící obrázky" value={meta?.counts.missingApprox ?? 0} color="#dc2626" />
            <Metric label="Podezřelé obrázky" value={meta?.counts.suspiciousApprox ?? 0} color="#f97316" />
            <Metric label="Homepage bez obrázku" value={meta?.counts.homepageWithoutImageApprox ?? 0} color="#7c3aed" />
            <Metric label="Ruční override" value={meta?.counts.manualOverrideRows ?? 0} color="#2563eb" />
          </div>
        </header>

        <MissingLeafletPhotos />
        {status ? <div role="status" style={{ padding: 10, border: "1px solid #bfdbfe", background: "#eff6ff", borderRadius: 8 }}>{status}</div> : null}

        <div style={{ display: "grid", gridTemplateColumns: "minmax(320px, 430px) minmax(0, 1fr)", gap: 14, alignItems: "start" }}>
          <section style={{ display: "grid", gap: 8 }}>
            <strong>{loading ? "Načítám..." : `Produkty (${offers.length})`}</strong>
            <div style={{ display: "grid", gap: 8, maxHeight: "72vh", overflow: "auto", paddingRight: 4 }}>
              {offers.map((offer) => (
                <button
                  key={offer.offerId}
                  type="button"
                  onClick={() => setSelectedOfferId(offer.offerId)}
                  style={{
                    textAlign: "left",
                    border: selectedOffer?.offerId === offer.offerId ? "2px solid #2563eb" : "1px solid #e2e8f0",
                    borderRadius: 8,
                    background: "#fff",
                    padding: 10,
                    display: "grid",
                    gridTemplateColumns: "74px 1fr",
                    gap: 10,
                  }}
                >
                  <Thumb url={offer.imageUrl} title={offer.title} />
                  <span style={{ display: "grid", gap: 4 }}>
                    <strong>{offer.title}</strong>
                    <span>{offer.store} | offer_id {offer.offerId}</span>
                    <span style={{ color: statusColor(offer.status), fontWeight: 700 }}>
                      {statusLabel(offer.status)}
                    </span>
                  </span>
                </button>
              ))}
            </div>
          </section>

          <section style={{ background: "#fff", border: "1px solid #e2e8f0", borderRadius: 8, padding: 14, display: "grid", gap: 12 }}>
            {selectedOffer ? (
              <>
                <div style={{ display: "grid", gridTemplateColumns: "220px 1fr", gap: 14 }}>
                  <Thumb url={selectedOffer.imageUrl} title={selectedOffer.title} large />
                  <div style={{ display: "grid", gap: 6 }}>
                    <h2 style={{ margin: 0 }}>{selectedOffer.title}</h2>
                    <div>{selectedOffer.store}</div>
                    <div>offer_id: {selectedOffer.offerId}</div>
                    <div>entity_key: {selectedOffer.entityKey ?? "-"}</div>
                    <div>product_type: {selectedOffer.productTypeKey ?? "-"}</div>
                  </div>
                </div>

                <label>
                  Hledat jiný obrázek
                  <input
                    value={candidateQuery}
                    onChange={(event) => setCandidateQuery(event.target.value)}
                    style={{ width: "100%", padding: 10, border: "1px solid #cbd5e1", borderRadius: 8 }}
                  />
                </label>

                <div>
                  <strong>Doporučené obrázky</strong>
                  {detailLoading ? <p>Načítám kandidáty...</p> : null}
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(150px, 1fr))", gap: 10, marginTop: 8 }}>
                    {visibleCandidates.map((candidate) => (
                      <button
                        key={candidate.id}
                        type="button"
                        onClick={() => {
                          setSelectedImageUrl(candidate.imageUrl);
                          setAltText(candidate.altText || candidate.readableName || candidate.label);
                          setManualUrl("");
                        }}
                        style={{
                          border: selectedImageUrl === candidate.imageUrl ? "2px solid #2563eb" : "1px solid #e2e8f0",
                          borderRadius: 8,
                          background: "#fff",
                          padding: 8,
                          textAlign: "left",
                          display: "grid",
                          gap: 6,
                        }}
                      >
                        <Thumb url={candidate.imageUrl} title={candidate.label} />
                        <strong>{candidate.readableName ?? candidate.label}</strong>
                        <span>{candidate.source}</span>
                        <span>score {candidate.score}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <label>
                  Alt text
                  <input value={altText} onChange={(event) => setAltText(event.target.value)} />
                </label>

                <fieldset style={{ border: "1px solid #e2e8f0", borderRadius: 8 }}>
                  <legend>Režim uložení</legend>
                  <label><input type="radio" checked={scope === "offer"} onChange={() => setScope("offer")} /> jen tento offer_id</label>{" "}
                  <label><input type="radio" checked={scope === "entity"} disabled={!!lockedOfferId || !selectedOffer.entityKey} onChange={() => setScope("entity")} /> všechny stejné podle entity_key</label>{" "}
                  <label><input type="radio" checked={scope === "product_type"} disabled={!!lockedOfferId || !selectedOffer.productTypeKey} onChange={() => setScope("product_type")} /> product type / podobné produkty</label>
                </fieldset>

                <details>
                  <summary>Pokročilá ruční URL</summary>
                  <input
                    disabled={!!lockedOfferId}
                    value={manualUrl}
                    onChange={(event) => {
                      setManualUrl(event.target.value);
                      setSelectedImageUrl("");
                    }}
                    placeholder="https://..."
                    style={{ width: "100%" }}
                  />
                </details>

                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  <button type="button" onClick={() => void saveOverride(false)}>Uložit obrázek</button>
                  <button type="button" onClick={() => void saveOverride(true)}>Odebrat obrázek</button>
                  <button type="button" onClick={() => void revertOverride()}>Vrátit automatický obrázek</button>
                </div>
              </>
            ) : (
              <p>Vyber produkt vlevo.</p>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}

function Metric({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div style={{ border: `1px solid ${color}`, borderRadius: 8, padding: "8px 10px", background: "#fff" }}>
      <strong style={{ color }}>{value}</strong> {label}
    </div>
  );
}

function Thumb({ url, title, large = false }: { url: string | null; title: string; large?: boolean }) {
  const size = large ? 220 : 74;
  return (
    <span style={{ width: size, height: size, display: "grid", placeItems: "center", background: "#f1f5f9", borderRadius: 8, overflow: "hidden" }}>
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt={title} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
      ) : (
        <span style={{ color: "#64748b", fontSize: 12, textAlign: "center", padding: 6 }}>bez obrázku</span>
      )}
    </span>
  );
}
