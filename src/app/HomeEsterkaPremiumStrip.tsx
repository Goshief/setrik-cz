import Link from "next/link";
import { HOME_LANDING } from "./homeCopy";
import landing from "./homeLanding.module.css";

export function HomeEsterkaPremiumStrip() {
  return (
    <section
      className={landing.esterkaStrip}
      aria-labelledby="home-esterka-premium-title"
    >
      <div className={landing.esterkaAvatar} aria-hidden="true">
        👩‍💼
      </div>
      <div>
        <h2 id="home-esterka-premium-title" className={landing.esterkaTitle}>
          {HOME_LANDING.esterkaPremiumTitle}
        </h2>
        <p className={landing.esterkaBody}>{HOME_LANDING.esterkaPremiumBody}</p>
      </div>
      <Link href="/zrnka" className={landing.esterkaCta}>
        {HOME_LANDING.esterkaPremiumCta}
      </Link>
    </section>
  );
}
