import { HOME_EDUKACE, HOME_LANDING } from "./homeCopy";
import landing from "./homeLanding.module.css";

export function HomeTrustStrip() {
  return (
    <section className={landing.trustStrip} aria-label="Důvěra a přehled">
      <div className={landing.trustCard}>
        <div className={landing.trustIcon} aria-hidden="true">
          💡
        </div>
        <h3 className={landing.trustTitle}>{HOME_LANDING.trustHow}</h3>
        <p className={landing.trustSub}>
          {HOME_EDUKACE.title} — detaily v sekci níže na stránce.
        </p>
      </div>
      <div className={landing.trustCard}>
        <div className={landing.trustIcon} aria-hidden="true">
          🤝
        </div>
        <h3 className={landing.trustTitle}>{HOME_LANDING.trustPartner}</h3>
        <p className={landing.trustSub}>
          Pracujeme s letákovými daty a transparentním zobrazením orientačních
          rozdílů.
        </p>
      </div>
      <div className={landing.trustCard}>
        <div className={landing.trustIcon} aria-hidden="true">
          🏪
        </div>
        <h3 className={landing.trustTitle}>{HOME_LANDING.trustRetailers}</h3>
        <p className={landing.trustSub}>{HOME_LANDING.trustRetailersSub}</p>
        <div className={landing.trustRetailers} aria-hidden="true">
          <span>Lidl</span>
          <span>·</span>
          <span>Kaufland</span>
          <span>·</span>
          <span>Billa</span>
        </div>
      </div>
    </section>
  );
}
