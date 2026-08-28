import Link from "next/link";
import { HOME_LANDING } from "./homeCopy";
import dashboard from "./referenceDashboard.module.css";

const LEGACY_UNVERIFIED_HERO = "Šetřete až 8 000 Kč měsíčně na vašich nákupech!";

export function HomeHero({
  title,
  subtitle = HOME_LANDING.heroSubtitle,
  cta = HOME_LANDING.heroCta,
  ctaHref = "/akce",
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
    <section className={dashboard.hero} aria-labelledby="home-hero-title">
      <h1 id="home-hero-title" className={dashboard.heroTitle}>
        {safeTitle ?? "Nejlepší letákové nabídky na jednom místě"}
      </h1>
      <p className={dashboard.heroSubtitle}>
        {subtitle || "Sledujeme aktuální letákové nabídky z více obchodů, abyste vždy našli to nejvýhodnější."}
      </p>
      {sponsored ? <span>Aktuální výběr může obsahovat sponzorované nabídky.</span> : null}
      <div className={dashboard.heroActions}>
        <Link className={dashboard.heroPrimary} href={ctaHref || "/akce"}>
          {cta || "Prohlédnout všechny akce"} →
        </Link>
        <Link className={dashboard.heroSecondary} href="/akce?sort=discount">
          Největší slevy dnes
        </Link>
      </div>
      <div className={dashboard.heroStats} aria-label="Přehled nabídky Šetříku">
        <span className={dashboard.heroStat}><span className={dashboard.heroStatDot}>✓</span><span><strong>Aktuální akce</strong>z reálných dat</span></span>
        <span className={dashboard.heroStat}><span className={dashboard.heroStatDot}>⌂</span><span><strong>Více obchodů</strong>na jednom místě</span></span>
        <span className={dashboard.heroStat}><span className={dashboard.heroStatDot}>↓</span><span><strong>Hlídání cen</strong>výhodnější nákup</span></span>
        <span className={dashboard.heroStat}><span className={dashboard.heroStatDot}>↻</span><span><strong>Aktualizováno</strong>průběžně</span></span>
      </div>
    </section>
  );
}
