import { HOME_LANDING } from "./homeCopy";
import landing from "./homeLanding.module.css";

export function HomeTrustStrip() {
  return (
    <section className={landing.trustStrip} aria-label="Důvěra a přehled">
      <div className={landing.trustCard}>
        <div className={landing.trustIcon} aria-hidden="true">💡</div>
        <h3 className={landing.trustTitle}>Ověření nabídky</h3>
        <p className={landing.trustSub}>Konečnou cenu a platnost akce si ověřte u prodejce.</p>
      </div>
      <div className={landing.trustCard}>
        <div className={landing.trustIcon} aria-hidden="true">
          🤝
        </div>
        <h3 className={landing.trustTitle}>{HOME_LANDING.trustPartner}</h3>
        <p className={landing.trustSub}>
          Šetřík není oficiální službou žádného z řetězců v porovnání.
        </p>
      </div>
      <div className={landing.trustCard}>
        <div className={landing.trustIcon} aria-hidden="true">
          🏪
        </div>
        <h3 className={landing.trustTitle}>{HOME_LANDING.trustRetailers}</h3>
        <p className={landing.trustSub}>{HOME_LANDING.trustRetailersSub}</p>
      </div>
    </section>
  );
}
