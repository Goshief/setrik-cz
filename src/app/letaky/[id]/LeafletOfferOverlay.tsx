"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import type { OfferRow } from "@/lib/offerDisplay";
import { OfferShoppingActions } from "@/components/shopping/OfferShoppingActions";
import styles from "./LeafletOfferOverlay.module.css";

type Hotspot = {
  offerId: string;
  page: number;
  x: number;
  y: number;
  width: number;
  height: number;
  offerHref: string;
  compareHref: string;
  offer: OfferRow;
};

type Payload = { hotspots?: Hotspot[]; unavailable?: boolean };

function label(offer: OfferRow): string {
  return String(offer.product_name ?? offer.extracted_name ?? offer.normalized_name ?? "Nabídka").trim() || "Nabídka";
}

function price(offer: OfferRow): string | null {
  const raw = offer.price_after_sale ?? offer.price_corrected_total ?? offer.price_total;
  const value = typeof raw === "number" ? raw : Number.parseFloat(String(raw ?? ""));
  if (!Number.isFinite(value) || value <= 0) return null;
  return `${value.toLocaleString("cs-CZ", { maximumFractionDigits: 2 })} Kč`;
}

export function LeafletOfferOverlay({ leafletId, page }: { leafletId: string; page: number }) {
  const [hotspots, setHotspots] = useState<Hotspot[]>([]);
  const [openId, setOpenId] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    void fetch(`/api/letaky/${encodeURIComponent(leafletId)}/hotspots`, {
      signal: controller.signal,
    })
      .then((response) => response.json())
      .then((payload: Payload) => {
        if (!controller.signal.aborted && Array.isArray(payload.hotspots)) setHotspots(payload.hotspots);
      })
      .catch(() => undefined);
    return () => controller.abort();
  }, [leafletId]);

  useEffect(() => setOpenId(null), [page]);

  const visible = useMemo(() => hotspots.filter((hotspot) => hotspot.page === page), [hotspots, page]);
  if (!visible.length) return null;

  return (
    <div className={styles.layer} aria-label={`Produkty na straně ${page}`}>
      {visible.map((hotspot) => {
        const isOpen = openId === hotspot.offerId;
        const name = label(hotspot.offer);
        const offerPrice = price(hotspot.offer);
        return (
          <div
            className={styles.anchor}
            key={`${hotspot.offerId}:${hotspot.page}:${hotspot.x}:${hotspot.y}`}
            style={{
              left: `${hotspot.x * 100}%`,
              top: `${hotspot.y * 100}%`,
              width: `${hotspot.width * 100}%`,
              height: `${hotspot.height * 100}%`,
            }}
          >
            <button
              type="button"
              className={styles.hotspot}
              aria-label={`${name}${offerPrice ? `, ${offerPrice}` : ""}`}
              aria-expanded={isOpen}
              onClick={() => setOpenId(isOpen ? null : hotspot.offerId)}
              onFocus={() => setOpenId(hotspot.offerId)}
            >
              <span className={styles.marker} aria-hidden="true">+</span>
            </button>
            {isOpen ? (
              <div className={styles.popover} role="dialog" aria-label={`Nabídka ${name}`}>
                <strong>{name}</strong>
                {offerPrice ? <span className={styles.price}>{offerPrice}</span> : null}
                <span className={styles.store}>{String(hotspot.offer.store_name ?? hotspot.offer.store_id ?? "")}</span>
                <div className={styles.links}>
                  <Link href={hotspot.offerHref}>Detail akce</Link>
                  <Link href={hotspot.compareHref}>Porovnat ceny</Link>
                </div>
                <OfferShoppingActions
                  offer={hotspot.offer}
                  layout="card"
                  labelAdd="Přidat do seznamu"
                  labelInList="V seznamu"
                />
              </div>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}
