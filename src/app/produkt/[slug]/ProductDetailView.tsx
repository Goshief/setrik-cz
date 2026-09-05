import Link from "next/link";
import type { OfferDetailContextCard } from "@/lib/offerDetailContext";
import type { OfferDetailViewModel } from "@/lib/offerDetailViewModel";
import type { CanonicalProductImage } from "@/lib/productImages";
import type { StoreBranchRow } from "@/lib/storeBranches";
import type { OfferPriceInsight } from "@/lib/offerPriceInsight";
import type { PriceHistorySnapshot } from "@/lib/offerPriceHistory";
import { classifyProductOfferSection } from "@/lib/productOfferSections";
import { ProductNearbyBranches } from "./ProductNearbyBranches";
import { PriceHistoryChart } from "./PriceHistoryChart";
import { PriceAlertControl } from "./PriceAlertControl";
import styles from "./page.module.css";

type Props = {
  viewModel: OfferDetailViewModel;
  offers: OfferDetailContextCard[];
  alternatives: OfferDetailContextCard[];
  branches: StoreBranchRow[];
  canonicalImage?: CanonicalProductImage | null;
  priceInsight: OfferPriceInsight;
  priceHistorySnapshots: PriceHistorySnapshot[];
  concreteOfferPath: string;
};

function kc(value: number): string {
  return `${new Intl.NumberFormat("cs-CZ", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value)} Kč`;
}

function unitPrice(card: OfferDetailContextCard): string {
  if (card.unitPriceKc == null || !card.unitLabel) return "—";
  return `${kc(card.unitPriceKc)} ${card.unitLabel.replace("Kč ", "")}`;
}

function OfferTable({
  offers,
  bestPrice,
  leaflet,
}: {
  offers: OfferDetailContextCard[];
  bestPrice: number | null;
  leaflet: boolean;
}) {
  if (offers.length === 0) {
    return (
      <p className={styles.empty}>
        {leaflet
          ? "Pro tento produkt nyní nemáme doloženou aktivní letákovou akci."
          : "Pro tento produkt nyní nemáme doloženou další aktuální cenu mimo leták."}
      </p>
    );
  }

  return (
    <div className={styles.table} role="table">
      <div className={styles.header} role="row">
        <span role="columnheader">Obchod</span>
        <span role="columnheader">Cena</span>
        <span role="columnheader">Běžná / klubová</span>
        <span role="columnheader">Jednotková cena</span>
        <span role="columnheader">Detail</span>
      </div>
      {offers.map((offer) => {
        const difference = bestPrice == null ? null : Math.max(0, offer.mainPriceKc - bestPrice);
        return (
          <div className={styles.row} role="row" key={offer.offerId}>
            <span role="cell">
              <strong>{offer.storeName}</strong>
              {leaflet ? <small className={styles.leafletBadge}>LETÁKOVÁ AKCE</small> : <small>Aktuální cena</small>}
              {leaflet && (offer.validFrom || offer.validTo) ? (
                <small>Platí {offer.validFrom ?? "?"}–{offer.validTo ?? "?"}</small>
              ) : null}
            </span>
            <span role="cell" className={styles.price}>
              {kc(offer.mainPriceKc)}
              {difference != null && difference > 0.009 ? <small>+{kc(difference)} proti nejlevnější</small> : difference != null ? <small>Nejlevnější</small> : null}
            </span>
            <span role="cell">
              {offer.referencePriceKc != null ? <small>Běžně {kc(offer.referencePriceKc)}</small> : null}
              {offer.loyaltyPriceKc != null ? <small>Klubově {kc(offer.loyaltyPriceKc)}</small> : null}
              {offer.referencePriceKc == null && offer.loyaltyPriceKc == null ? "—" : null}
            </span>
            <span role="cell">{unitPrice(offer)}</span>
            <span role="cell"><Link href={offer.canonicalPath}>Zobrazit nabídku</Link></span>
          </div>
        );
      })}
    </div>
  );
}

export function ProductDetailView({
  viewModel: vm,
  offers,
  alternatives,
  branches,
  canonicalImage = null,
  priceInsight,
  priceHistorySnapshots,
  concreteOfferPath,
}: Props) {
  const best = offers[0] ?? null;
  const bestPrice = best?.mainPriceKc ?? null;
  const leafletOffers = offers.filter(
    (offer) => classifyProductOfferSection(offer) === "leaflet",
  );
  const currentOffers = offers.filter(
    (offer) => classifyProductOfferSection(offer) === "current",
  );
  const productKey = String(
    vm.shopping.offer.product_family_key ??
      vm.shopping.offer.comparable_group_key ??
      vm.shopping.offer.id,
  );
  const bestIsLeaflet = best ? classifyProductOfferSection(best) === "leaflet" : false;

  return (
    <main className={styles.page} data-testid="canonical-product-page">
      <nav className={styles.breadcrumb} aria-label="Drobečková navigace">
        <Link href="/">Domů</Link><span>›</span>
        <Link href="/slevy">Kategorie</Link><span>›</span>
        <span aria-current="page">{vm.identity.name}</span>
      </nav>

      <header className={styles.hero}>
        <div className={styles.heroContent}>
          <p className={styles.eyebrow}>Chytrý produkt</p>
          <h1>{vm.identity.name}</h1>
          {vm.identity.packaging ? <p className={styles.packaging}>{vm.identity.packaging}</p> : null}
          <div className={styles.meta}>
            {vm.identity.brand ? <span>Značka: <strong>{vm.identity.brand}</strong></span> : null}
            {vm.identity.category ? <span>Kategorie: <strong>{vm.identity.category}</strong></span> : null}
          </div>
          {priceInsight.atHistoricalMinimum ? (
            <div className={styles.historicalMinimumBadge} data-testid="historical-minimum-badge">
              Na historickém minimu
              {priceInsight.minimumPrice != null ? <span>{kc(priceInsight.minimumPrice)}</span> : null}
            </div>
          ) : null}
          {best ? (
            <div className={styles.best}>
              Nejlepší doložená aktuální cena: <strong>{kc(best.mainPriceKc)}</strong>
              {" "}v obchodě <strong>{best.storeName}</strong>
              {bestIsLeaflet ? <span className={styles.leafletBadge}>LETÁKOVÁ AKCE</span> : <span className={styles.currentPriceBadge}>AKTUÁLNÍ CENA</span>}
            </div>
          ) : (
            <p className={styles.empty}>Aktuálně nemáme doloženou aktivní cenu.</p>
          )}
        </div>
        {canonicalImage ? (
          <figure className={styles.productImageWrap} data-testid="canonical-product-image">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              className={styles.productImage}
              src={canonicalImage.imageUrl}
              alt={canonicalImage.altText ?? vm.identity.name}
              loading="eager"
            />
            {canonicalImage.imageRole === "representative" ? (
              <figcaption className={styles.productImageCaption}>Ilustrační obrázek produktu</figcaption>
            ) : null}
          </figure>
        ) : null}
      </header>

      <section className={styles.panel} aria-labelledby="product-prices-title">
        <div className={styles.heading}>
          <div>
            <h2 id="product-prices-title">Ceny stejného produktu</h2>
            <p>Letákové akce držíme odděleně od ostatních aktuálních cen. Porovnáváme jen shodnou produktovou identitu a srovnatelné balení.</p>
          </div>
          <Link href={concreteOfferPath}>Detail výchozí nabídky</Link>
        </div>

        <div className={styles.offerSection} data-testid="leaflet-offers-section">
          <div className={styles.offerSectionHeading}>
            <h3>Letákové akce</h3>
            <span className={styles.leafletBadge}>LETÁKOVÁ AKCE</span>
          </div>
          <OfferTable offers={leafletOffers} bestPrice={bestPrice} leaflet />
        </div>

        <div className={styles.offerSection} data-testid="current-offers-section">
          <div className={styles.offerSectionHeading}>
            <h3>Ostatní aktuální ceny</h3>
            <span className={styles.currentPriceBadge}>AKTUÁLNÍ CENA</span>
          </div>
          <OfferTable offers={currentOffers} bestPrice={bestPrice} leaflet={false} />
        </div>
      </section>

      <PriceAlertControl
        productKey={productKey}
        productName={vm.identity.name}
        currentPrice={best?.mainPriceKc ?? null}
      />

      <section className={styles.panel} aria-labelledby="price-history-title" data-testid="price-history">
        <div className={styles.heading}><div><h2 id="price-history-title">Historie ceny</h2><p>Doporučení vychází jen z uložených cenových snapshotů, ne z marketingového odhadu.</p></div><strong className={styles.recommendation} data-state={priceInsight.recommendation}>{priceInsight.label}</strong></div>
        <div className={styles.setrikScoreCard} data-testid="setrik-score">
          <div>
            <span>Šetřík skóre</span>
            <strong>{priceInsight.setrikScore == null ? "—" : `${priceInsight.setrikScore}/100`}</strong>
          </div>
          <div>
            <b>{priceInsight.setrikScoreLabel}</b>
            <small>Skóre porovnává aktuální cenu s historickým minimem a typickou cenou. Při kratší historii je záměrně konzervativnější.</small>
          </div>
        </div>
        <p>{priceInsight.explanation}</p>
        <PriceHistoryChart
          snapshots={priceHistorySnapshots}
          currentPrice={best?.mainPriceKc ?? null}
        />
        {priceInsight.minimumPrice != null && priceInsight.medianPrice != null ? (
          <dl className={styles.historyStats}>
            <div><dt>Historické minimum</dt><dd>{kc(priceInsight.minimumPrice)}</dd></div>
            <div><dt>Medián denních minim</dt><dd>{kc(priceInsight.medianPrice)}</dd></div>
            <div><dt>Dny s pozorováním</dt><dd>{priceInsight.observationDays}</dd></div>
            <div><dt>Rozpětí historie</dt><dd>{priceInsight.historySpanDays} dní</dd></div>
          </dl>
        ) : null}
        <small className={styles.historyNote}>{priceInsight.stockUpNote}</small>
      </section>

      <ProductNearbyBranches branches={branches} />

      <section className={styles.panel} aria-labelledby="product-alternatives-title">
        <div className={styles.heading}><div><h2 id="product-alternatives-title">Levnější alternativy</h2><p>Podobné výrobky ve stejné bezpečně povolené srovnávací skupině. Nejde o totožný produkt.</p></div><Link href="/muj-nakupni-seznam">Upravit pravidla alternativ</Link></div>
        {alternatives.length > 0 ? (
          <ul className={styles.alternativeList}>
            {alternatives.map((offer) => {
              const savingKc = bestPrice != null ? Math.max(0, bestPrice - offer.mainPriceKc) : 0;
              const savingPct = bestPrice != null && bestPrice > 0 && savingKc > 0
                ? Math.round((savingKc / bestPrice) * 100)
                : 0;
              return (
                <li key={offer.offerId}>
                  <div>
                    <strong>{offer.name}{offer.packaging ? ` · ${offer.packaging}` : ""}</strong>
                    <small>{offer.storeName} · Bezpečná alternativa, není stejný produkt</small>
                    <small>Jednotková cena: {unitPrice(offer)}</small>
                    {savingKc > 0.009 ? <small>Ušetříte {kc(savingKc)}{savingPct > 0 ? ` (${savingPct} %)` : ""}</small> : null}
                  </div>
                  <b>{kc(offer.mainPriceKc)}</b>
                  <Link href={offer.canonicalPath}>Zobrazit</Link>
                </li>
              );
            })}
          </ul>
        ) : <p className={styles.empty} data-testid="product-alternatives-empty">Nemáme bezpečně doloženou levnější alternativu odpovídající stejné produktové skupině.</p>}
      </section>

      <aside className={styles.notice}>Podobné alternativy zde nejsou vydávány za stejný produkt. Pravidla značky a balení nastavíte u položky v nákupním seznamu.</aside>
    </main>
  );
}
