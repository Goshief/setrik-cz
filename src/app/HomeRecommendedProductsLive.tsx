"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import type { OfferRow } from "@/lib/offerDisplay";
import { buildOfferSlug } from "@/lib/offerSlug";
import { getProductTypeImageUrl } from "@/lib/product-types";
import styles from "./HomeCenitoBlocks.module.css";
import landing from "./homeLanding.module.css";

const SELECT_COLUMNS = [
  "id",
  "store_id",
  "extracted_name",
  "normalized_name",
  "price_total",
  "price_after_sale",
  "image_url",
  "candidate_image_url",
  "approved_image_key",
  "valid_from",
  "valid_to",
].join(",");

type Layout = "grid" | "carousel";

type Props = {
  initialOffers: OfferRow[];
  layout?: Layout;
  maxCards?: number;
};

function storeName(offer: OfferRow): string {
  const record = offer as unknown as Record<string, unknown>;
  return String(record.store_name ?? record.store ?? offer.store_id ?? "Akční nabídka");
}

function normalizeRows(value: unknown): OfferRow[] {
  if (!Array.isArray(value)) return [];
  return value.filter((row): row is OfferRow => Boolean(row && typeof row === "object"));
}

function uniqueProducts(rows: OfferRow[], limit: number): OfferRow[] {
  const seen = new Set<string>();
  const result: OfferRow[] = [];

  for (const offer of rows) {
    const record = offer as unknown as Record<string, unknown>;
    const key = String(
      record.normalized_name ?? record.extracted_name ?? record.approved_image_key ?? offer.id,
    )
      .trim()
      .toLocaleLowerCase("cs-CZ");
    if (!key || seen.has(key)) continue;
    seen.add(key);
    result.push(offer);
    if (result.length >= limit) break;
  }

  return result;
}

function imageForOffer(offer: OfferRow): string {
  const record = offer as unknown as Record<string, unknown>;
  const approvedKey = typeof record.approved_image_key === "string" ? record.approved_image_key : "";
  const approved = getProductTypeImageUrl(approvedKey);
  if (approved) return approved;
  if (typeof record.image_url === "string" && record.image_url.trim()) return record.image_url;
  if (typeof record.candidate_image_url === "string" && record.candidate_image_url.trim()) {
    return record.candidate_image_url;
  }
  return "";
}

async function fetchSupabaseProducts(signal: AbortSignal, maxCards: number): Promise<OfferRow[]> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY ??
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return [];

  const params = new URLSearchParams({
    select: SELECT_COLUMNS,
    order: "id.desc",
    limit: String(Math.max(48, maxCards * 8)),
  });

  const timeoutController = new AbortController();
  const timeout = window.setTimeout(() => timeoutController.abort(), 8_000);
  const forwardAbort = () => timeoutController.abort();
  signal.addEventListener("abort", forwardAbort, { once: true });

  try {
    const response = await fetch(`${url.replace(/\/+$/, "")}/rest/v1/offers_raw?${params.toString()}`, {
      signal: timeoutController.signal,
      cache: "no-store",
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
        Accept: "application/json",
      },
    });

    if (!response.ok) return [];
    return uniqueProducts(normalizeRows(await response.json()), maxCards);
  } finally {
    window.clearTimeout(timeout);
    signal.removeEventListener("abort", forwardAbort);
  }
}

function productName(offer: OfferRow): string {
  const record = offer as unknown as Record<string, unknown>;
  return String(record.product_name ?? record.name ?? record.extracted_name ?? record.normalized_name ?? "Produkt");
}

function productPrice(offer: OfferRow): string {
  const record = offer as unknown as Record<string, unknown>;
  const rawPrice = record.price_after_sale ?? record.price_total;
  return rawPrice == null ? "" : `${String(rawPrice).replace(".", ",")} Kč`;
}

export function HomeRecommendedProductsLive({
  initialOffers,
  layout = "grid",
  maxCards = layout === "carousel" ? 12 : 6,
}: Props) {
  const initial = useMemo(
    () => uniqueProducts(initialOffers, maxCards),
    [initialOffers, maxCards],
  );
  const [offers, setOffers] = useState<OfferRow[]>(initial);
  const [loading, setLoading] = useState(initial.length === 0);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (initial.length > 0) {
      setOffers(initial);
      setLoading(false);
      setFailed(false);
      return;
    }

    const controller = new AbortController();
    let active = true;

    void (async () => {
      try {
        const rows = await fetchSupabaseProducts(controller.signal, maxCards);
        if (!active) return;
        setOffers(rows);
        setFailed(rows.length === 0);
      } catch {
        if (!active || controller.signal.aborted) return;
        setFailed(true);
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
      controller.abort();
    };
  }, [initial, maxCards]);

  if (offers.length === 0) {
    const text = loading
      ? "Načítám aktuální produkty z databáze nabídek…"
      : failed
        ? "Databáze produktů je teď dočasně nedostupná."
        : "Momentálně nejsou dostupné produkty.";

    if (layout === "carousel") {
      return (
        <div className={landing.carouselWrap} data-home-offers-state="loading-supabase">
          <p>{text}</p>
        </div>
      );
    }

    return (
      <div className={styles.productGrid} data-home-recommended-state={loading ? "loading-supabase" : "empty-supabase"}>
        <p>{text}</p>
      </div>
    );
  }

  if (layout === "carousel") {
    return (
      <div className={landing.carouselWrap} data-home-offers-state="supabase-products">
        <ul className={landing.carousel} aria-label="Produkty z databáze">
          {offers.map((offer, index) => {
            const name = productName(offer);
            const image = imageForOffer(offer);
            const price = productPrice(offer);
            return (
              <li key={`${String(offer.id)}-supabase-product-${index}`} className={landing.card} data-testid="homepage-supabase-product-card">
                <div className={landing.cardImageWrap}>
                  {image ? (
                    <img src={image} alt={name} className={landing.cardImage} loading="lazy" />
                  ) : (
                    <div className={landing.cardImagePlaceholder}><span>Bez obrázku</span></div>
                  )}
                </div>
                <div className={landing.cardBody}>
                  <p className={landing.cardStore}>{storeName(offer)}</p>
                  <h3 className={landing.cardTitle}>{name}</h3>
                  {price ? <p className={landing.cardPrice}>{price}</p> : null}
                  <Link href={`/nabidky/${buildOfferSlug(offer)}`} className={landing.cardDetailCta}>
                    Zobrazit produkt
                  </Link>
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    );
  }

  return (
    <div className={styles.productGrid} data-home-recommended-state="supabase-products">
      {offers.map((offer, index) => {
        const image = imageForOffer(offer);
        const name = productName(offer);
        const price = productPrice(offer);

        return (
          <Link key={`${String(offer.id)}-recommended-live-${index}`} href={`/nabidky/${buildOfferSlug(offer)}`} className={styles.productCard}>
            <div className={styles.productVisual}>
              {image ? <img src={image} alt={name} className={styles.productImage} loading="lazy" /> : <span className={styles.productFallback}>%</span>}
            </div>
            <strong>{name}</strong>
            <span>{storeName(offer)}</span>
            {price ? <b>{price}</b> : null}
          </Link>
        );
      })}
    </div>
  );
}
