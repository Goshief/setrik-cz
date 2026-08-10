import Link from "next/link";
import { HOME_LANDING } from "./homeCopy";
import landing from "./homeLanding.module.css";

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
  return (
    <section
      className={landing.hero}
      aria-labelledby="home-hero-title"
      data-highlighted={highlighted ? "true" : undefined}
      data-sponsored={sponsored ? "true" : undefined}
    >
      <div className={landing.heroText}>
        <h1 id="home-hero-title" className={landing.heroTitle}>
          {title ?? (
            <>
              <span>Šetřete </span>
              <span className={landing.heroTitleAccent}>až 8 000 Kč měsíčně</span> na
              vašich nákupech!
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
        <p className={landing.heroLegal}>{HOME_LANDING.heroLegalMicro}</p>
      </div>
      <div className={landing.heroVisual} aria-hidden="true">
        <div className={landing.heroBag}>
          <div className={landing.heroBagTop} />
          <div className={landing.heroBagBody}>
            <span className={landing.heroFood} title="mléko">
              🥛
            </span>
            <span className={landing.heroFood} title="pečivo">
              🥖
            </span>
            <span className={landing.heroFood} title="banány">
              🍌
            </span>
            <span className={landing.heroFood} title="sýr">
              🧀
            </span>
            <span className={landing.heroFood} title="zelenina">
              🥬
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
