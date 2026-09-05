"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import type { ActiveLeaflet } from "@/lib/activeLeaflet";
import { ACTIVE_LEAFLETS_API_PATH, isLeafletDocumentId } from "@/lib/activeLeaflet";
import {
  ALL_RETAILERS,
  filterLeafletsByRetailer,
  leafletRetailers,
  letakyCatalogPath,
  resolveRetailerFilter,
} from "./letakyCatalog";
import styles from "./letaky.module.css";

type ApiPayload = { leaflets: ActiveLeaflet[]; unavailable: boolean };

type Props = {
  initialLeaflets: ActiveLeaflet[];
  initialUnavailable?: boolean;
};

function isActiveLeafletPayload(value: unknown): value is ActiveLeaflet {
  if (typeof value !== "object" || value == null) return false;
  const row = value as Record<string, unknown>;
  return (
    typeof row.id === "string" &&
    isLeafletDocumentId(row.id) &&
    typeof row.retailerId === "string" &&
    typeof row.retailerName === "string" &&
    typeof row.title === "string" &&
    typeof row.validLabel === "string" &&
    typeof row.href === "string" &&
    row.href === `/letaky/${encodeURIComponent(row.id)}`
  );
}

function isPayload(value: unknown): value is ApiPayload {
  if (typeof value !== "object" || value == null) return false;
  const row = value as Record<string, unknown>;
  return (
    typeof row.unavailable === "boolean" &&
    Array.isArray(row.leaflets) &&
    row.leaflets.every(isActiveLeafletPayload)
  );
}

function leafletWord(count: number): string {
  if (count === 1) return "leták";
  if (count >= 2 && count <= 4) return "letáky";
  return "letáků";
}

export function LetakyCatalogClient({ initialLeaflets, initialUnavailable = false }: Props) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [leaflets, setLeaflets] = useState(initialLeaflets);
  const [unavailable, setUnavailable] = useState(initialUnavailable);
  const [loading, setLoading] = useState(initialLeaflets.length === 0 && !initialUnavailable);

  const retailers = useMemo(() => leafletRetailers(leaflets), [leaflets]);
  const rawRetailer = searchParams.get("retailer");
  const selectedRetailer = resolveRetailerFilter(rawRetailer, retailers);
  const visibleLeaflets = useMemo(
    () => filterLeafletsByRetailer(leaflets, selectedRetailer),
    [leaflets, selectedRetailer],
  );

  useEffect(() => {
    const normalizedRaw = String(rawRetailer ?? "").trim().toLowerCase();
    const isInvalid =
      normalizedRaw !== "" &&
      normalizedRaw !== ALL_RETAILERS &&
      selectedRetailer === ALL_RETAILERS;
    if (isInvalid) {
      router.replace("/letaky", { scroll: false });
    }
  }, [rawRetailer, router, selectedRetailer]);

  useEffect(() => {
    const controller = new AbortController();
    let cancelled = false;

    async function refresh() {
      try {
        const response = await fetch(ACTIVE_LEAFLETS_API_PATH, {
          signal: controller.signal,
          cache: "no-store",
        });
        const payload: unknown = await response.json().catch(() => null);
        if (cancelled) return;
        if (!isPayload(payload)) throw new Error("letaky_invalid_payload");
        setLeaflets(payload.leaflets);
        setUnavailable(payload.unavailable);
      } catch {
        if (!cancelled && !controller.signal.aborted && leaflets.length === 0) {
          setUnavailable(true);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void refresh();
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, []); // one live refresh after the server-rendered snapshot

  function selectRetailer(retailer: string | null) {
    router.replace(letakyCatalogPath(retailer), { scroll: false });
  }

  return (
    <main className={styles.page}>
      <header className={styles.hero}>
        <p className={styles.eyebrow}>Aktuální veřejné letáky</p>
        <h1>Akční letáky</h1>
        <p className={styles.lead}>
          Prohlédněte si celé aktuální letáky obchodů přímo na Šetříku.
        </p>
      </header>

      {retailers.length > 0 ? (
        <nav className={styles.filters} aria-label="Filtrovat letáky podle obchodu">
          <button
            type="button"
            onClick={() => selectRetailer(null)}
            className={selectedRetailer === ALL_RETAILERS ? styles.filterActive : styles.filter}
            aria-pressed={selectedRetailer === ALL_RETAILERS}
          >
            Všechny <span aria-hidden="true">({leaflets.length})</span>
          </button>
          {retailers.map((retailer) => (
            <button
              type="button"
              key={retailer.id}
              onClick={() => selectRetailer(retailer.id)}
              className={selectedRetailer === retailer.id ? styles.filterActive : styles.filter}
              aria-pressed={selectedRetailer === retailer.id}
            >
              {retailer.name} <span aria-hidden="true">({retailer.count})</span>
            </button>
          ))}
        </nav>
      ) : null}

      <div className={styles.statusRow} aria-live="polite">
        {loading ? "Načítáme aktuální letáky…" : null}
        {!loading && unavailable && leaflets.length === 0
          ? "Aktuální letáky jsou dočasně nedostupné."
          : null}
        {!loading && !unavailable && leaflets.length === 0
          ? "Aktuálně nemáme žádný platný leták k zobrazení."
          : null}
        {!loading && leaflets.length > 0
          ? `${visibleLeaflets.length} ${leafletWord(visibleLeaflets.length)}`
          : null}
      </div>

      {visibleLeaflets.length > 0 ? (
        <section className={styles.grid} aria-label="Aktuální letáky">
          {visibleLeaflets.map((leaflet) => (
            <article className={styles.card} key={leaflet.id}>
              <Link href={leaflet.href} className={styles.cardLink}>
                <div className={styles.coverWrap}>
                  {leaflet.coverHref ? (
                    <img
                      src={leaflet.coverHref}
                      alt={`${leaflet.retailerName} – ${leaflet.title}`}
                      className={styles.cover}
                      loading="lazy"
                    />
                  ) : (
                    <span className={styles.coverFallback}>{leaflet.retailerName}</span>
                  )}
                </div>
                <div className={styles.body}>
                  <strong className={styles.retailer}>{leaflet.retailerName}</strong>
                  <span className={styles.title}>{leaflet.title}</span>
                  <span className={styles.validity}>Platí {leaflet.validLabel}</span>
                  {leaflet.pageCount ? (
                    <span className={styles.pages}>{leaflet.pageCount} stran</span>
                  ) : null}
                </div>
              </Link>
            </article>
          ))}
        </section>
      ) : !loading && leaflets.length > 0 ? (
        <p className={styles.emptyFilter}>Pro tento obchod teď nemáme aktuální leták.</p>
      ) : null}
    </main>
  );
}
