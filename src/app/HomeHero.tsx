import Link from "next/link";
import { ArrowRight, Leaf, Search, ShoppingBasket } from "lucide-react";
import { HOME_LANDING } from "./homeCopy";
import landing from "./homeLanding.module.css";
import type { ReactNode } from "react";

const LEGACY_UNVERIFIED_HERO = "Šetřete až 8 000 Kč měsíčně na vašich nákupech!";

export function HomeHero({
  title,
  subtitle = HOME_LANDING.heroSubtitle,
  cta = HOME_LANDING.heroCta,
  ctaHref = "/hledani",
  highlighted = false,
  sponsored = false,
  savingsBadge,
}: {
  title?: string;
  subtitle?: string;
  cta?: string;
  ctaHref?: string;
  highlighted?: boolean;
  sponsored?: boolean;
  savingsBadge?: ReactNode;
}) {
  const safeTitle = title?.trim() === LEGACY_UNVERIFIED_HERO ? undefined : title;

  return (
    <section
      className={landing.hero}
      aria-labelledby="home-hero-title"
      data-highlighted={highlighted ? "true" : undefined}
      data-sponsored={sponsored ? "true" : undefined}
    >
      <div className={landing.heroText}>
        <span className={landing.heroEyebrow}><Leaf size={14} aria-hidden="true" /> Chytřejší nákupy. Více prostoru pro radost.</span>
        <h1 id="home-hero-title" className={landing.heroTitle}>
          {safeTitle ?? (
            <>
              <span>Chytře plánujte nákupy </span>
              <span className={landing.heroTitleAccent}>podle aktuálních nabídek.</span>
            </>
          )}
        </h1>
        <p className={landing.heroSubtitle}>{subtitle}</p>
        {sponsored ? (
          <p className={landing.heroLegal}>Sponzorovaný obsah</p>
        ) : null}
        <Link className={landing.heroCta} href={ctaHref || "/hledani"}>
          <Search size={18} aria-hidden="true" /> {cta} <ArrowRight size={17} aria-hidden="true" />
        </Link>
        <Link className={landing.heroSecondaryCta} href="/muj-nakupni-seznam"><ShoppingBasket size={18} aria-hidden="true" /> Můj nákupní seznam</Link>
        <p className={landing.heroLegal}>
          Zobrazené ceny a rozdíly vycházejí z dostupných dat; konkrétní nabídka se může lišit podle prodejny a času.
        </p>
      </div>
      <div className={landing.heroVisual}>
        <div className={landing.heroGroceryVisual} aria-hidden="true">
          <div className={landing.heroGroceries}>
            <img src="/category-images/produce.webp" alt="" width={104} height={104} decoding="async" />
            <img src="/category-images/bakery.webp" alt="" width={104} height={104} decoding="async" />
            <img src="/category-images/dairy.webp" alt="" width={104} height={104} decoding="async" />
          </div>
          <div className={landing.heroPaperBag}>
            <img src="/setrik-logo.svg" alt="" width={56} height={56} decoding="async" />
            <span>Chytřejší<br />nákupy</span>
          </div>
        </div>
        {savingsBadge}
      </div>
    </section>
  );
}
