import Link from "next/link";
import type { OfferRow } from "@/lib/offerDisplay";
import type { ActiveLeaflet } from "@/lib/activeLeaflet";
import type { ProductCardData } from "@/components/prehled/types";
import { HomeRecommendedProductsLive } from "./HomeRecommendedProductsLive";
import { HomeOfferCarousel } from "./HomeOfferCarousel";
import styles from "./HomeCenitoBlocks.module.css";

const categories = [
  ["Ovoce a zelenina", "produce", "ovoce zelenina"], ["Pekárna a cukrárna", "bakery", "pečivo"], ["Mléčné a chlazené", "dairy", "mléko"], ["Maso a ryby", "meat", "maso"], ["Uzeniny a lahůdky", "deli", "uzeniny"], ["Trvanlivé potraviny", "pantry", "těstoviny"], ["Nápoje", "drinks", "nápoje"], ["Mražené potraviny", "frozen", "mražené"], ["Hotová jídla", "ready", "hotová jídla"], ["Drogerie", "household", "drogerie"], ["Kosmetika", "cosmetics", "kosmetika"], ["Dítě", "baby", "dětské"], ["Zvířata", "pets", "zvířata"],
] as const;

const approvedCategoryImages: Record<string, string> = {
  produce: "/category-images/produce.webp", bakery: "/category-images/bakery.webp", dairy: "/category-images/dairy.webp", meat: "/category-images/meat-fish.webp", deli: "/category-images/deli.webp", pantry: "/category-images/pantry.webp", drinks: "/category-images/drinks.svg", frozen: "/category-images/frozen.svg", ready: "/category-images/ready.svg", household: "/category-images/household.svg", cosmetics: "/category-images/cosmetics.svg", baby: "/category-images/baby.svg", pets: "/category-images/pets.svg",
};

export function HomeCategoriesBlock({ embedded = false }: { embedded?: boolean }) {
  if (!embedded) return null;
  return (
    <section className={`${styles.section} ${styles.categoryEmbedded}`} aria-labelledby="home-categories-heading">
      <div className={styles.sectionHeader}><div><h2 id="home-categories-heading" className={styles.heading}>Procházejte kategorie</h2><p className={styles.lead}>Vyberte si část nákupu a rovnou zobrazte odpovídající nabídky.</p></div></div>
      <div className={styles.categoryRail}>
        {categories.map(([label, thumb, query]) => {
          const approvedImage = approvedCategoryImages[thumb];
          return <Link key={label} href={`/hledani?q=${encodeURIComponent(query)}`} className={styles.categoryCard}><span className={styles.categoryVisual} aria-hidden="true">{approvedImage ? <img src={approvedImage} alt="" className={styles.categoryThumb} loading="lazy" /> : <svg className={styles.categoryThumb} viewBox="0 0 120 88" focusable="false"><use href={`/category-thumbnails.svg#${thumb}`} /></svg>}</span><span className={styles.categoryLabel}>{label}</span></Link>;
        })}
      </div>
    </section>
  );
}

export function HomeLeafletsBlock({ leaflets, unavailable = false, loading = false }: { leaflets: ActiveLeaflet[]; unavailable?: boolean; loading?: boolean }) {
  const bestByRetailer = new Map<string, ActiveLeaflet>();
  for (const leaflet of leaflets) {
    const current = bestByRetailer.get(leaflet.retailerId);
    const currentPages = current?.pageCount ?? 0;
    const candidatePages = leaflet.pageCount ?? 0;
    if (!current || candidatePages > currentPages) bestByRetailer.set(leaflet.retailerId, leaflet);
  }
  const visibleLeaflets = [...bestByRetailer.values()].slice(0, 8);
  const state = loading ? "loading" : unavailable ? "unavailable" : visibleLeaflets.length ? "live" : "empty";
  return (
    <section className={styles.section} aria-labelledby="home-leaflets-heading">
      <div className={styles.sectionHeader}>
        <div><h2 id="home-leaflets-heading" className={styles.heading}>Akční letáky</h2><p className={styles.lead}>Aktuální akce z obchodů, které má Šetřík právě v nabídce.</p></div>
        <Link href="/letaky" className={styles.moreLink}>Všechny akce</Link>
      </div>
      <div className={styles.leafletGrid} data-home-leaflets-state={state}>
        {state === "live" ? visibleLeaflets.map((leaflet) => (
          <Link key={leaflet.id} href={leaflet.href} className={styles.leafletCard} aria-label={`${leaflet.retailerName}, ${leaflet.validLabel}`}>
            <div className={styles.leafletVisual}>
              {leaflet.coverHref ? (
                <img
                  src={leaflet.coverHref}
                  alt={`${leaflet.retailerName} – první strana letáku`}
                  className={styles.leafletImage}
                  loading="lazy"
                  decoding="async"
                />
              ) : <span className={styles.leafletFallback}>{leaflet.retailerName}</span>}
            </div>
            <div className={styles.leafletBody}><strong>{leaflet.retailerName}</strong><b>{leaflet.validLabel}</b></div>
          </Link>
        )) : null}
      </div>
      {state === "loading" ? <p className={styles.lead}>Načítáme aktuální letáky…</p> : null}
      {state === "unavailable" ? <p className={styles.lead}>Aktuální letáky jsou dočasně nedostupné.</p> : null}
      {state === "empty" ? <p className={styles.lead}>Aktuálně nemáme žádný platný leták k zobrazení.</p> : null}
    </section>
  );
}

export function HomeRecommendedProductsBlock({ offers, productCardsByOfferId, statusDateYmd, unavailable = false, loading = false }: { offers: OfferRow[]; productCardsByOfferId: Record<string, ProductCardData>; statusDateYmd: string; unavailable?: boolean; loading?: boolean }) {
  return (
    <section className={styles.section} aria-labelledby="home-recommended-heading">
      <div className={styles.sectionHeader}><div><h2 id="home-recommended-heading" className={styles.heading}>Doporučené produkty</h2><p className={styles.lead}>Výběr aktuálních produktů přímo z databáze nabídek.</p></div></div>
      {offers.length ? (
        <HomeOfferCarousel
          offers={offers.slice(0, 6)}
          statusDateYmd={statusDateYmd}
          productCardsByOfferId={productCardsByOfferId}
          maxCards={6}
          ariaLabel="Doporučené produkty"
          variant="recommended"
          unavailable={unavailable}
          loading={loading}
        />
      ) : <HomeRecommendedProductsLive initialOffers={[]} unavailable={unavailable} loading={loading} />}
    </section>
  );
}
