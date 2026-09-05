import Link from "next/link";
import type { OfferDetailContextCard } from "@/lib/offerDetailContext";
import type { OfferPriceInsight } from "@/lib/offerPriceInsight";
import type { PriceHistorySnapshot } from "@/lib/offerPriceHistory";
import { PriceHistoryChart } from "@/app/produkt/[slug]/PriceHistoryChart";
import { OfferDetailShareActions } from "./OfferDetailShareActions";
import styles from "./OfferDetailExtras.module.css";

type Props = {
  productName: string;
  canonicalPath: string;
  currentPrice: number | null;
  validTo: string | null;
  todayYmd: string;
  priceInsight: OfferPriceInsight;
  priceHistorySnapshots: PriceHistorySnapshot[];
  alternatives: OfferDetailContextCard[];
};

function kc(value: number): string {
  return `${new Intl.NumberFormat("cs-CZ", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value)} Kč`;
}

function daysUntil(validTo: string | null, todayYmd: string): number | null {
  if (!validTo) return null;
  const end = Date.parse(`${validTo}T12:00:00Z`);
  const today = Date.parse(`${todayYmd}T12:00:00Z`);
  if (!Number.isFinite(end) || !Number.isFinite(today)) return null;
  return Math.ceil((end - today) / 86_400_000);
}

function validityText(days: number | null): string | null {
  if (days == null) return null;
  if (days < 0) return "Akce skončila.";
  if (days === 0) return "Akce končí dnes.";
  if (days === 1) return "Akce končí zítra.";
  return `Akce končí za ${days} dní.`;
}

export function OfferDetailInsights({
  productName,
  canonicalPath,
  currentPrice,
  validTo,
  todayYmd,
  priceInsight,
  priceHistorySnapshots,
  alternatives,
}: Props) {
  const remainingDays = daysUntil(validTo, todayYmd);
  const validity = validityText(remainingDays);

  return (
    <div className={styles.insights} data-testid="offer-detail-insights">
      <section className={styles.panel} aria-labelledby="offer-history-title" data-testid="offer-price-history">
        <h2 id="offer-history-title">Historie ceny a doporučení</h2>
        <p>Rozhodnutí vychází z doložených cenových snapshotů produktu, ne z placené AI ani marketingového odhadu.</p>
        <div>
          <span className={styles.recommendation}>{priceInsight.label}</span>
          {priceInsight.atHistoricalMinimum ? <span className={styles.minimumBadge}>Na historickém minimu</span> : null}
        </div>
        <p>{priceInsight.explanation}</p>
        <div className={styles.scoreGrid}>
          <div className={styles.metric} data-testid="offer-setrik-score">
            <span>Šetřík skóre</span>
            <strong>{priceInsight.setrikScore == null ? "—" : `${priceInsight.setrikScore}/100`}</strong>
            <small>{priceInsight.setrikScoreLabel}</small>
          </div>
          <div className={styles.metric}>
            <span>Historické minimum</span>
            <strong>{priceInsight.minimumPrice == null ? "—" : kc(priceInsight.minimumPrice)}</strong>
          </div>
          <div className={styles.metric}>
            <span>Typická cena</span>
            <strong>{priceInsight.medianPrice == null ? "—" : kc(priceInsight.medianPrice)}</strong>
            <small>medián denních minim</small>
          </div>
          <div className={styles.metric}>
            <span>Historie</span>
            <strong>{priceInsight.observationDays} dní</strong>
            <small>rozpětí {priceInsight.historySpanDays} dní</small>
          </div>
        </div>
        <PriceHistoryChart snapshots={priceHistorySnapshots} currentPrice={currentPrice} />
      </section>

      {validity ? (
        <section className={styles.panel} aria-labelledby="offer-validity-countdown">
          <h2 id="offer-validity-countdown">Platnost akce</h2>
          <p className={styles.validity}>{validity}</p>
          {remainingDays != null && remainingDays >= 0 && remainingDays <= 3 ? <p>Nabídka brzy končí — ověřte dostupnost v konkrétní prodejně.</p> : null}
        </section>
      ) : null}

      <section className={styles.panel} aria-labelledby="offer-alternatives-title" data-testid="offer-cheaper-alternatives">
        <h2 id="offer-alternatives-title">Levnější alternativy</h2>
        <p>Podobné produkty ze schválené srovnávací skupiny. Nejde o totožný produkt.</p>
        {alternatives.length ? (
          <ul className={styles.alternativeList}>
            {alternatives.slice(0, 4).map((alternative) => {
              const saving = currentPrice == null ? 0 : Math.max(0, currentPrice - alternative.mainPriceKc);
              const savingPct = currentPrice && saving > 0 ? Math.round((saving / currentPrice) * 100) : 0;
              return (
                <li key={alternative.offerId}>
                  <div>
                    <strong>{alternative.name}{alternative.packaging ? ` · ${alternative.packaging}` : ""}</strong>
                    <small>{alternative.storeName}</small>
                    {alternative.unitPriceKc != null && alternative.unitLabel ? <small>{kc(alternative.unitPriceKc)} {alternative.unitLabel.replace("Kč ", "")}</small> : null}
                    {saving > 0.009 ? <small>Levnější o {kc(saving)}{savingPct ? ` (${savingPct} %)` : ""}</small> : null}
                  </div>
                  <div>
                    <strong>{kc(alternative.mainPriceKc)}</strong><br />
                    <Link href={alternative.canonicalPath}>Zobrazit</Link>
                  </div>
                </li>
              );
            })}
          </ul>
        ) : <p>Teď nemáme bezpečně doloženou levnější alternativu.</p>}
      </section>

      <section className={styles.panel} aria-labelledby="offer-plan-title">
        <h2 id="offer-plan-title">Naplánovat nejlevnější nákup</h2>
        <p>Přidejte nabídku do seznamu a nechte Šetřík spočítat nejlevnější variantu pro 1 nebo 2 obchody přímo v nákupním seznamu.</p>
        <Link className={styles.planLink} href="/muj-nakupni-seznam#plan-nakupu">Otevřít nákupní seznam a plán</Link>
      </section>

      <OfferDetailShareActions title={productName} canonicalPath={canonicalPath} />
    </div>
  );
}
