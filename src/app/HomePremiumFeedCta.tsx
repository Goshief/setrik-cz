import Link from "next/link";
import { HOME_LANDING } from "./homeCopy";
import landing from "./homeLanding.module.css";

export function HomePremiumFeedCta() {
  return (
    <div className={landing.premiumFeedCta}>
      <Link href="/zrnka" className={landing.premiumFeedBtn}>
        <span>
          {HOME_LANDING.premiumFeedLead} <span aria-hidden="true">🔒</span>
        </span>
        <span className={landing.premiumFeedSub}>
          {HOME_LANDING.premiumFeedCta}
        </span>
      </Link>
    </div>
  );
}
