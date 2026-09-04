import Link from "next/link";
import type { OfferRow } from "@/lib/offerDisplay";
import type { ProductCardData } from "@/components/prehled/types";
import { HomeRecommendedProductsLive } from "./HomeRecommendedProductsLive";
import {
  LEAFLET_CATALOG_PATH,
  selectRenderableHomeLeaflets,
  type ActiveLeaflet,
} from "@/lib/activeLeaflet";
import styles from "./HomeCenitoBlocks.module.css";

const categories = [
  ["Ovoce a zelenina", "produce", "ovoce zelenina"],
  ["Pekárna a cukrárna", "bakery", "pečivo"],
  ["Mléčné a chlazené", "dairy", "mléko"],
  ["Maso a ryby", "meat", "maso"],
  ["Uzeniny a lahůdky", "deli", "uzeniny"],
  ["Trvanlivé potraviny", "pantry", "těstoviny"],
  ["Nápoje", "drinks", "nápoje"],
  ["Mražené potraviny", "frozen", "mražené"],
  ["Hotová jídla", "ready", "hotová jídla"],
  ["Drogerie", "household", "drogerie"],
  ["Kosmetika", "cosmetics", "kosmetika"],
  ["Dítě", "baby", "dětské"],
  ["Zvířata", "pets", "zvířata"],
] as const;

const approvedCategoryImages: Record<string, string> = {
  produce: "/category-images/produce.webp",
  bakery: "/category-images/bakery.webp",
  dairy: "/category-images/dairy.webp",
  meat: "/category-images/meat-fish.webp",
  deli: "/category-images/deli.webp",
  pantry: "/category-images/pantry.webp",
  drinks: "/category-images/drinks.svg",
  frozen: "/category-images/frozen.svg",
  ready: "/category-images/ready.svg",
  household: "/category-images/household.svg",
  cosmetics: "/category-images/cosmetics.svg",
  baby: "/category-images/baby.svg",
  pets: "/category-images/pets.svg",
};

export type HomeLeafletsState = "loading" | "live" | "empty" | "unavailable";

export function HomeCategoriesBlock({ embedded = false }: { embedded?: boolean }) {
  if (!embedded) return null;

  return (
    <section className={`${styles.section} ${styles.categoryEmbedded}`} aria-labelledby="home-categories-heading">
      <div className={styles.sectionHeader}>
        <div>
          <h2 id="home-categories-heading" className={styles.heading}>Procházejte kategorie</h2>
          <p className={styles.lead}>Vyberte si část nákupu a rovnou zobrazte odpovídající nabídky.</p>
        </div>
      </div>
      <div className={styles.categoryRail}>
        {categories.map(([label, thumb, query]) => {
          const approvedImage = approvedCategoryImages[thumb];
          return (
            <Link key={label} href={`/hledani?q=${encodeURIComponent(query)}`} className={styles.categoryCard}>
              <span className={styles.categoryVisual} aria-hidden="true">
                {approvedImage ? (
                  <img src={approvedImage} alt="" className={styles.categoryThumb} loading="lazy" />
                ) : (
                  <svg className={styles.categoryThumb} viewBox="0 0 120 88" focusable="false">
                    <use href={`/category-thumbnails.svg#${thumb}`} />
                  </svg>
                )}
              </span>
              <span className={styles.categoryLabel}>{label}</span>
            </Link>
          );
        })}
      </div>
    </section>
  );
}

export function HomeLeafletsBlock({
  leaflets,
  state = "live",
}: {
  leaflets: readonly ActiveLeaflet[];
  state?: HomeLeafletsState;
}) {
  const cards = selectRenderableHomeLeaflets(leaflets);
  const resolvedState: HomeLeafletsState =
    state === "loading" || state === "unavailable"
      ? state
      : cards.length === 0
        ? "empty"
        : "live";

  return (
    <section
      className={styles.section}
      aria-labelledby="home-leaflets-heading"
      data-testid="home-leaflets-section"
    >
      <div className={styles.sectionHeader}>
        <div>
          <h2 id="home-leaflets-heading" className={styles.heading}>Akční letáky</h2>
          <p className={styles.lead}>Aktuální letáky obchodů, které má Šetřík právě k dispozici.</p>
        </div>
        <Link href={LEAFLET_CATALOG_PATH} className={styles.moreLink}>
          Všechny letáky
        </Link>
      </div>
      {resolvedState === "loading" ? (
        <p className={styles.leafletStatus} role="status" data-home-leaflets-state="loading">
          Načítáme aktuální letáky…
        </p>
      ) : resolvedState === "unavailable" ? (
        <p className={styles.leafletStatus} role="alert" data-home-leaflets-state="unavailable">
          Aktuální letáky se teď nepodařilo načíst. Zkuste to prosím znovu.
        </p>
      ) : resolvedState === "empty" ? (
        <p className={styles.leafletStatus} role="status" data-home-leaflets-state="empty">
          Teď nemáme žádný aktuálně platný leták. Produktové nabídky z letáků najdete v Akcích, ne tady.
        </p>
      ) : (
        <div className={styles.leafletGrid} data-home-leaflets-state="live">
          {cards.map((leaflet) => (
            <Link key={leaflet.id} href={leaflet.href} className={styles.leafletCard}>
              <div className={styles.leafletVisual}>
                {leaflet.coverHref ? (
                  <img
                    src={leaflet.coverHref}
                    alt=""
                    className={styles.leafletImage}
                    loading="lazy"
                  />
                ) : (
                  <span className={styles.leafletFallback}>{leaflet.retailerName}</span>
                )}
              </div>
              <div className={styles.leafletBody}>
                <strong>{leaflet.retailerName}</strong>
                <span>{leaflet.title}</span>
                <b>{leaflet.validLabel}</b>
              </div>
            </Link>
          ))}
        </div>
      )}
    </section>
  );
}

export function HomeRecommendedProductsBlock({
  offers,
  unavailable = false,
  loading = false,
}: {
  offers: OfferRow[];
  productCardsByOfferId: Record<string, ProductCardData>;
  unavailable?: boolean;
  loading?: boolean;
}) {
  return (
    <section className={styles.section} aria-labelledby="home-recommended-heading">
      <div className={styles.sectionHeader}>
        <div>
          <h2 id="home-recommended-heading" className={styles.heading}>Doporučené produkty</h2>
          <p className={styles.lead}>Výběr aktuálních produktů přímo z databáze nabídek.</p>
        </div>
      </div>
      <HomeRecommendedProductsLive
        initialOffers={offers.slice(0, 6)}
        unavailable={unavailable}
        loading={loading}
      />
    </section>
  );
}
