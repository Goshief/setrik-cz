import Link from "next/link";
import type { OfferRow } from "@/lib/offerDisplay";
import { buildOfferSlug } from "@/lib/offerSlug";
import { offerCardMapKey } from "@/lib/offerId";
import type { ProductCardData } from "@/components/prehled/types";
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

const productImageBase =
  "https://qeemacnpokbklmmyidet.supabase.co/storage/v1/object/public/product-types";

const fallbackRecommendedProducts = [
  ["Ovoce a zelenina", "banan.png", "ovoce zelenina"],
  ["Čerstvá zelenina", "rajce.png", "zelenina"],
  ["Sladkosti", "cokolada.png", "čokoláda"],
  ["Káva a čaj", "kava.png", "káva"],
  ["Uzeniny", "salam.png", "uzeniny"],
  ["Šunky", "sunka.png", "šunka"],
] as const;

const fallbackLeaflets = [
  ["Lidl", "lidl"],
  ["Kaufland", "kaufland"],
  ["Billa", "billa"],
  ["Albert", "albert"],
] as const;

function storeName(offer: OfferRow): string {
  return String(
    (offer as unknown as Record<string, unknown>).store_name ??
      (offer as unknown as Record<string, unknown>).store ??
      offer.store_id ??
      "Akční nabídka",
  );
}

export function HomeCategoriesBlock({ embedded = false }: { embedded?: boolean }) {
  // Kategorie mají na homepage jediné místo: přímo pod nákupním košíkem.
  // Starší samostatné volání v HomeFeedView necháváme dočasně bez výstupu,
  // aby se rail nevykreslil dvakrát.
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
        {categories.map(([label, thumb, query]) => (
          <Link key={label} href={`/hledani?q=${encodeURIComponent(query)}`} className={styles.categoryCard}>
            <span className={styles.categoryVisual} aria-hidden="true">
              <svg className={styles.categoryThumb} viewBox="0 0 120 88" focusable="false">
                <use href={`/category-thumbnails.svg#${thumb}`} />
              </svg>
            </span>
            <span className={styles.categoryLabel}>{label}</span>
          </Link>
        ))}
      </div>
    </section>
  );
}

export function HomeLeafletsBlock({ offers }: { offers: OfferRow[] }) {
  const leafletOffers = offers.slice(0, 8);
  return (
    <section className={styles.section} aria-labelledby="home-leaflets-heading">
      <div className={styles.sectionHeader}>
        <div>
          <h2 id="home-leaflets-heading" className={styles.heading}>Akční letáky</h2>
          <p className={styles.lead}>Aktuální akce z obchodů, které má Šetřík právě v nabídce.</p>
        </div>
        <Link href="/akce" className={styles.moreLink}>Všechny akce</Link>
      </div>
      <div className={styles.leafletGrid}>
        {leafletOffers.length > 0
          ? leafletOffers.map((offer, index) => {
              const record = offer as unknown as Record<string, unknown>;
              const image = typeof record.image_url === "string" ? record.image_url : typeof record.image === "string" ? record.image : "";
              const name = String(record.product_name ?? record.name ?? record.extracted_name ?? "Akční nabídka");
              const rawPrice = record.price ?? record.price_total ?? record.price_after_sale;
              const price = rawPrice == null ? "" : `${String(rawPrice).replace(".", ",")} Kč`;
              const href = `/nabidky/${buildOfferSlug(offer)}`;
              return (
                <Link key={`${offerCardMapKey(offer)}-${index}`} href={href} className={styles.leafletCard}>
                  <div className={styles.leafletVisual}>
                    {image ? <img src={image} alt="" className={styles.leafletImage} loading="lazy" /> : <span className={styles.leafletFallback}>AKCE</span>}
                  </div>
                  <div className={styles.leafletBody}>
                    <strong>{storeName(offer)}</strong>
                    <span>{name}</span>
                    {price ? <b>{price}</b> : null}
                  </div>
                </Link>
              );
            })
          : fallbackLeaflets.map(([store, slug]) => (
              <Link key={slug} href={`/obchody/${slug}`} className={styles.leafletCard}>
                <div className={styles.leafletVisual}>
                  <span className={styles.leafletFallback}>{store}</span>
                </div>
                <div className={styles.leafletBody}>
                  <strong>{store}</strong>
                  <span>Prohlédnout aktuální nabídky obchodu</span>
                </div>
              </Link>
            ))}
      </div>
    </section>
  );
}

export function HomeRecommendedProductsBlock({
  offers,
  productCardsByOfferId,
}: {
  offers: OfferRow[];
  productCardsByOfferId: Record<string, ProductCardData>;
}) {
  const recommended = offers.slice(0, 6);
  return (
    <section className={styles.section} aria-labelledby="home-recommended-heading">
      <div className={styles.sectionHeader}>
        <div>
          <h2 id="home-recommended-heading" className={styles.heading}>Doporučené produkty</h2>
          <p className={styles.lead}>Výběr nabídek, které stojí za rychlou kontrolu.</p>
        </div>
      </div>
      <div className={styles.productGrid}>
        {recommended.length > 0
          ? recommended.map((offer, index) => {
              const record = offer as unknown as Record<string, unknown>;
              const card = productCardsByOfferId[offerCardMapKey(offer)];
              const image = typeof record.image_url === "string" ? record.image_url : typeof record.image === "string" ? record.image : "";
              const name = String(record.product_name ?? record.name ?? record.extracted_name ?? card?.title ?? "Produkt");
              const rawPrice = record.price ?? record.price_total ?? record.price_after_sale;
              const price = rawPrice == null ? "" : `${String(rawPrice).replace(".", ",")} Kč`;
              return (
                <Link key={`${offerCardMapKey(offer)}-recommended-${index}`} href={`/nabidky/${buildOfferSlug(offer)}`} className={styles.productCard}>
                  <div className={styles.productVisual}>
                    {image ? <img src={image} alt="" className={styles.productImage} loading="lazy" /> : <span className={styles.productFallback}>%</span>}
                  </div>
                  <strong>{name}</strong>
                  <span>{storeName(offer)}</span>
                  {price ? <b>{price}</b> : null}
                </Link>
              );
            })
          : fallbackRecommendedProducts.map(([name, image, query]) => (
              <Link
                key={name}
                href={`/hledani?q=${encodeURIComponent(query)}`}
                className={styles.productCard}
              >
                <div className={styles.productVisual}>
                  <img
                    src={`${productImageBase}/${image}`}
                    alt=""
                    className={styles.productImage}
                    loading="lazy"
                  />
                </div>
                <strong>{name}</strong>
                <span>Procházet aktuální nabídky</span>
              </Link>
            ))}
      </div>
    </section>
  );
}
