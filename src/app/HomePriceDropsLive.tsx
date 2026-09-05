"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import type { OfferRow } from "@/lib/offerDisplay";
import { buildProductSlug, productDetailPath } from "@/lib/offerSlug";
import { createBrowserSupabaseClient } from "@/lib/supabase/browser";
import styles from "./HomePriceDropsLive.module.css";

type Props = { offers: OfferRow[] };

type SnapshotRow = {
  store_id: string | number | null;
  product_family_key: string | null;
  price_total: unknown;
  created_at: string | null;
};

type DropItem = {
  offer: OfferRow;
  previousPrice: number;
  currentPrice: number;
  dropKc: number;
  dropPct: number;
};

const MAX_OFFERS = 24;
const MAX_STORES = 6;
const MAX_RESULTS = 6;

function offerName(offer: OfferRow): string {
  return String(offer.extracted_name ?? offer.normalized_name ?? "Produkt");
}

function storeName(offer: OfferRow): string {
  return String(
    (offer as unknown as Record<string, unknown>).store_name ??
      offer.store_id ??
      "Obchod",
  );
}

function money(value: number): string {
  return `${new Intl.NumberFormat("cs-CZ", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value)} Kč`;
}

function ymd(value: string | null): string | null {
  if (!value) return null;
  return value.match(/^(\d{4}-\d{2}-\d{2})/)?.[1] ?? null;
}

function todayYmdPrague(): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Prague",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const get = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

function buildDrops(offers: OfferRow[], rows: SnapshotRow[], todayYmd: string): DropItem[] {
  const offerByKey = new Map<string, OfferRow>();
  for (const offer of offers) {
    const storeId = String(offer.store_id ?? "").trim();
    const family = String(offer.product_family_key ?? "").trim();
    if (!storeId || !family) continue;
    offerByKey.set(`${storeId}::${family}`, offer);
  }

  const byKey = new Map<string, Map<string, number>>();
  for (const row of rows) {
    const storeId = String(row.store_id ?? "").trim();
    const family = String(row.product_family_key ?? "").trim();
    const day = ymd(row.created_at);
    const price = Number(row.price_total);
    if (!storeId || !family || !day || !Number.isFinite(price) || price <= 0) continue;
    const key = `${storeId}::${family}`;
    if (!offerByKey.has(key)) continue;
    const daily = byKey.get(key) ?? new Map<string, number>();
    daily.set(day, Math.min(daily.get(day) ?? Number.POSITIVE_INFINITY, price));
    byKey.set(key, daily);
  }

  const result: DropItem[] = [];
  for (const [key, daily] of byKey) {
    const days = [...daily.entries()].sort(([a], [b]) => a.localeCompare(b));
    if (days.length < 2) continue;
    const [previousDay, previousPrice] = days.at(-2)!;
    const [currentDay, currentPrice] = days.at(-1)!;
    if (
      currentDay !== todayYmd ||
      previousDay === currentDay ||
      currentPrice >= previousPrice - 0.009
    ) {
      continue;
    }
    const dropKc = Math.round((previousPrice - currentPrice) * 100) / 100;
    const dropPct = Math.round((dropKc / previousPrice) * 100);
    result.push({
      offer: offerByKey.get(key)!,
      previousPrice,
      currentPrice,
      dropKc,
      dropPct,
    });
  }

  return result
    .sort((a, b) => b.dropPct - a.dropPct || b.dropKc - a.dropKc)
    .slice(0, MAX_RESULTS);
}

export function HomePriceDropsLive({ offers }: Props) {
  const candidates = useMemo(() => {
    const seen = new Set<string>();
    const picked: OfferRow[] = [];
    for (const offer of offers) {
      const storeId = String(offer.store_id ?? "").trim();
      const family = String(offer.product_family_key ?? "").trim();
      if (!storeId || !family) continue;
      const key = `${storeId}::${family}`;
      if (seen.has(key)) continue;
      seen.add(key);
      picked.push(offer);
      if (picked.length >= MAX_OFFERS) break;
    }
    return picked;
  }, [offers]);

  const [drops, setDrops] = useState<DropItem[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (!candidates.length) {
      setDrops([]);
      setLoaded(true);
      return;
    }

    let cancelled = false;
    const controller = new AbortController();

    void (async () => {
      try {
        const supabase = createBrowserSupabaseClient();
        const cutoff = new Date(Date.now() - 3 * 86_400_000).toISOString();
        const todayYmd = todayYmdPrague();
        const groups = new Map<string, string[]>();
        for (const offer of candidates) {
          const storeId = String(offer.store_id ?? "").trim();
          const family = String(offer.product_family_key ?? "").trim();
          if (!storeId || !family) continue;
          const list = groups.get(storeId) ?? [];
          if (!list.includes(family)) list.push(family);
          groups.set(storeId, list);
        }

        const rows: SnapshotRow[] = [];
        const groupEntries = [...groups.entries()].slice(0, MAX_STORES);
        for (const [storeId, families] of groupEntries) {
          const { data, error } = await supabase
            .from("offer_price_snapshots")
            .select("store_id,product_family_key,price_total,created_at")
            .eq("store_id", storeId)
            .in("product_family_key", families)
            .gte("created_at", cutoff)
            .order("created_at", { ascending: true })
            .limit(300);
          if (error) continue;
          rows.push(...((data ?? []) as SnapshotRow[]));
          if (controller.signal.aborted) return;
        }

        if (!cancelled) setDrops(buildDrops(candidates, rows, todayYmd));
      } catch {
        if (!cancelled) setDrops([]);
      } finally {
        if (!cancelled) setLoaded(true);
      }
    })();

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [candidates]);

  if (!loaded || drops.length === 0) return null;

  return (
    <section className={styles.section} aria-labelledby="home-price-drops-heading">
      <div className={styles.header}>
        <div>
          <p className={styles.kicker}>Změna proti předchozímu dni</p>
          <h2 id="home-price-drops-heading">Dnes nejvíc zlevnily</h2>
          <p>Žebříček z aktuálních nabídek, kde máme doloženou cenu alespoň ze dvou dnů.</p>
        </div>
      </div>
      <div className={styles.grid}>
        {drops.map((item) => (
          <Link
            key={`${item.offer.store_id}-${item.offer.product_family_key}`}
            href={productDetailPath(buildProductSlug(item.offer))}
            className={styles.card}
          >
            <span className={styles.badge}>−{item.dropPct} %</span>
            <strong>{offerName(item.offer)}</strong>
            <small>{storeName(item.offer)}</small>
            <div className={styles.prices}>
              <s>{money(item.previousPrice)}</s>
              <b>{money(item.currentPrice)}</b>
            </div>
            <small>Pokles o {money(item.dropKc)}</small>
          </Link>
        ))}
      </div>
      <small className={styles.note}>Kvůli výkonu kontrolujeme omezený vzorek aktuálních produktů a jen poslední 3 dny historie.</small>
    </section>
  );
}
