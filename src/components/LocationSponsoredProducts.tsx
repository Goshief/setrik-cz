"use client";

import { useEffect, useState, type ReactNode } from "react";
import type { OfferRow } from "@/lib/offerDisplay";
import { isDbTrue } from "@/lib/offerDisplay";
import type { ProductCardData } from "@/components/prehled/types";
import type { HomeOffersApiResponse } from "@/lib/homeOffersLive";
import { HOME_OFFERS_API_PATH } from "@/lib/homeOffersLive";
import { HomeOfferCarousel } from "@/app/HomeOfferCarousel";
import styles from "./LocationSponsoredProducts.module.css";

type LocationSponsoredState = {
  enabled: boolean;
  offers: OfferRow[];
  statusDateYmd: string;
  cards: Record<string, ProductCardData>;
};

export function LocationSponsoredProducts({ legend }: { legend: ReactNode }) {
  const [data, setData] = useState<LocationSponsoredState | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    void fetch(HOME_OFFERS_API_PATH, { cache: "no-store", signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) return null;
        return response.json() as Promise<HomeOffersApiResponse>;
      })
      .then((body) => {
        if (!body || controller.signal.aborted || !Array.isArray(body.offers)) return;
        setData({
          enabled: body.sponsoredEnabled === true && !body.snapshotAsOf,
          offers: body.offers.filter((offer) => isDbTrue(offer.homepage_sponsored)).slice(0, 4),
          statusDateYmd: body.statusDateYmd,
          cards: body.productCardsByOfferId ?? {},
        });
      })
      .catch(() => { /* The map and its existing legend remain available on API failure. */ });
    return () => controller.abort();
  }, []);

  if (!data?.enabled) return <>{legend}</>;
  return (
    <section className={styles.panel} aria-labelledby="location-sponsored-heading">
      <div className={styles.header}>
        <div>
          <h2 id="location-sponsored-heading">Sponzorované produkty</h2>
          <p>Placená zvýraznění nabídek. Každá karta je označena a barevně odlišena podle obchodu.</p>
        </div>
        <strong className={styles.disclosure}>Sponzorováno</strong>
      </div>
      {data.offers.length ? (
        <HomeOfferCarousel
          offers={data.offers}
          statusDateYmd={data.statusDateYmd}
          productCardsByOfferId={data.cards}
          maxCards={4}
          ariaLabel="Sponzorované produkty na mapě"
          sponsored
        />
      ) : <p className={styles.empty}>Nyní nejsou aktivní žádné sponzorované produkty.</p>}
    </section>
  );
}
