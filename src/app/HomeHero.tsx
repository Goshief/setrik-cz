import Link from "next/link";
import { HOME_LANDING } from "./homeCopy";
import landing from "./homeLanding.module.css";

const LEGACY_UNVERIFIED_HERO = "Šetřete až 8 000 Kč měsíčně na vašich nákupech!";

export function HomeHero({
  title,
  subtitle = HOME_LANDING.heroSubtitle,
  cta = HOME_LANDING.heroCta,
  ctaHref = "/hledani",
  highlighted = false,
  sponsored = false,
}: {
  title?: string;
  subtitle?: string;
  cta?: string;
  ctaHref?: string;
  highlighted?: boolean;
  sponsored?: boolean;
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
        <h1 id="home-hero-title" className={landing.heroTitle}>
          {safeTitle ?? (
            <>
              <span>Naplánujte nákup </span>
              <span className={landing.heroTitleAccent}>podle aktuálních nabídek</span>
              <span> a svého okolí.</span>
            </>
          )}
        </h1>
        <p className={landing.heroSubtitle}>{subtitle}</p>
        {sponsored ? (
          <p className={landing.heroLegal}>Sponzorovaný obsah</p>
        ) : null}
        <Link className={landing.heroCta} href={ctaHref || "/hledani"}>
          {cta}
        </Link>
        <p className={landing.heroLegal}>
          Zobrazené ceny a rozdíly vycházejí z dostupných dat; konkrétní nabídka se může lišit podle prodejny a času.
        </p>
      </div>
      <div className={landing.heroVisual} aria-hidden="true">
        <div className={landing.heroBag}>
          <div className={landing.heroBagTop} />
          <div className={landing.heroBagBody}>
            <span className={landing.heroFood} title="mléko">🥛</span>
            <span className={landing.heroFood} title="pečivo">🥖</span>
            <span className={landing.heroFood} title="banány">🍌</span>
            <span className={landing.heroFood} title="sýr">🧀</span>
            <span className={landing.heroFood} title="zelenina">🥬</span>
          </div>
        </div>
      </div>
    </section>
  );
}
