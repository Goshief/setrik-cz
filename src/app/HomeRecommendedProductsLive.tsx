"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { OfferRow } from "@/lib/offerDisplay";
import { buildOfferSlug } from "@/lib/offerSlug";
import { offerCardMapKey } from "@/lib/offerId";
import styles from "./HomeCenitoBlocks.module.css";

const SELECT_COLUMNS = [
  "id",
  "store_id",
  "extracted_name",
  "normalized_name",
  "price_total",
  "price_after_sale",
  "image_url",
  "valid_from",
  "valid_to",
  "is_active_today",
].join(",");

function storeName(offer: OfferRow): string {
  const record = offer as unknown as Record<string, unknown>;
  return String(record.store_name ?? record.store ?? offer.store_id ?? "Akční nabídka");
}

function normalizeRows(value: unknown): OfferRow[] {
  if (!Array.isArray(value)) return [];
  return value.filter((row): row is OfferRow => Boolean(row && typeof row === "object"));
}

async function fetchSupabaseRows(table: "offers_visible" | "offers_raw", signal: AbortSignal): Promise<OfferRow[]> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY;
  if (!url || !key) return [];

  const params = new URLSearchParams({
    select: SELECT_COLUMNS,
    is_active_today: "eq.true",
    order: "id.desc",
    limit: "6",
  });

  const response = await fetch(`${url}/rest/v1/${table}?${params.toString()}`, {
    signal,
    cache: "no-store",
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      Accept: "application/json",
    },
  });

  if (!response.ok) return [];
  return normalizeRows(await response.json());
}

export function HomeRecommendedProductsLive({ initialOffers }: { initialOffers: OfferRow[] }) {
  const [offers, setOffers] = useState<OfferRow[]>(initialOffers.slice(0, 6));
  const [loading, setLoading] = useState(initialOffers.length === 0);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (initialOffers.length > 0) return;

    const controller = new AbortController();
    let active = true;

    void (async () => {
      try {
        let rows = await fetchSupabaseRows("offers_visible", controller.signal);
        if (rows.length === 0) {
          rows = await fetchSupabaseRows("offers_raw", controller.signal);
        }
        if (!active) return;
        setOffers(rows.slice(0, 6));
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
  }, [initialOffers]);

  if (offers.length === 0) {
    return (
      <div className={styles.productGrid} data-home-recommended-state={loading ? "loading-supabase" : "empty-supabase"}>
        <p>{loading ? "Načítám aktuální produkty ze Supabase…" : failed ? "Supabase teď nevrátila žádné aktivní produkty." : "Momentálně nejsou dostupné aktivní produkty."}</p>
      </div>
    );
  }

  return (
    <div className={styles.productGrid} data-home-recommended-state="supabase">
      {offers.map((offer, index) => {
        const record = offer as unknown as Record<string, unknown>;
        const image = typeof record.image_url === "string" ? record.image_url : "";
        const name = String(record.product_name ?? record.name ?? record.extracted_name ?? record.normalized_name ?? "Produkt");
        const rawPrice = record.price_total ?? record.price_after_sale;
        const price = rawPrice == null ? "" : `${String(rawPrice).replace(".", ",")} Kč`;

        return (
          <Link key={`${offerCardMapKey(offer)}-recommended-live-${index}`} href={`/nabidky/${buildOfferSlug(offer)}`} className={styles.productCard}>
            <div className={styles.productVisual}>
              {image ? <img src={image} alt="" className={styles.productImage} loading="lazy" /> : <span className={styles.productFallback}>%</span>}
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
