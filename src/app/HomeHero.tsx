import Link from "next/link";
import { HOME_LANDING } from "./homeCopy";
import styles from "./HomeHeroTarget.module.css";

const LEGACY_UNVERIFIED_HERO = "Šetřete až 8 000 Kč měsíčně na vašich nákupech!";

export function HomeHero({
  title,
  subtitle = HOME_LANDING.heroSubtitle,
  cta = HOME_LANDING.heroCta,
  ctaHref = "/akce",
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
      className={styles.hero}
      aria-labelledby="home-hero-title"
      data-highlighted={highlighted ? "true" : undefined}
      data-sponsored={sponsored ? "true" : undefined}
    >
      <div className={styles.text}>
        <span className={styles.eyebrow}>Aktuální letákové nabídky</span>
        <h1 id="home-hero-title" className={styles.title}>
          {safeTitle ?? "Nejlepší letákové nabídky na jednom místě"}
        </h1>
        <p className={styles.subtitle}>
          {subtitle || "Sledujeme aktuální nabídky obchodů, abyste rychle našli výhodnější nákup ve svém okolí."}
        </p>
        <div className={styles.actions}>
          <Link className={styles.primary} href={ctaHref || "/akce"}>
            {cta || "Prohlédnout všechny akce"} →
          </Link>
          <Link className={styles.secondary} href="/akce?sort=discount">
            Největší slevy dnes
          </Link>
        </div>
        <div className={styles.stats} aria-label="Přehled služby">
          <span className={styles.stat}><strong>Aktuální</strong> nabídky</span>
          <span className={styles.stat}><strong>Desítky</strong> obchodů</span>
          <span className={styles.stat}><strong>Denně</strong> aktualizováno</span>
        </div>
        {sponsored ? <p className={styles.legal}>Sponzorovaný obsah</p> : null}
      </div>
      <div className={styles.visual} aria-hidden="true">
        <div className={styles.ticketStack}>
          <div className={styles.ticket} />
          <span className={styles.productEmoji}>🥐</span>
        </div>
      </div>
    </section>
  );
}
