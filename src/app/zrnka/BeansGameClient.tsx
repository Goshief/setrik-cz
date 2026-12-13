"use client";

import Link from "next/link";
import { Leaderboard } from "@/components/Leaderboard";
import { useAuthOptional } from "@/components/AuthProvider";
import { useBeans } from "@/hooks/useBeans";
import { DailyBeansExtraTasks } from "./DailyBeansExtraTasks";
import styles from "./page.module.css";

const REWARDS = [
  { title: "10 % sleva na Premium", need: 30 },
  { title: "25 % sleva na Premium", need: 50 },
  { title: "Prodloužená zkušební verze", need: 75 },
  { title: "Premium na 1 měsíc", need: 100 },
] as const;

const COMING_ACTIONS = [
  "Sdílení úspory",
  "Pozvánky pro přátele",
  "Týdenní výzvy",
] as const;

export function BeansGameClient({ embedded = false }: { embedded?: boolean } = {}) {
  const Container = embedded ? "div" : "main";
  const auth = useAuthOptional();
  const {
    beans,
    streak,
    longestStreak,
    streakMult,
    loading,
    hydrated,
    mode,
    dailyLoginDone,
    saveProductDoneToday,
  } = useBeans();

  if (loading || !hydrated) {
    return (
      <Container className={styles.loading} aria-busy="true" aria-live="polite">
        <span className={styles.spinner} aria-hidden="true" />
        <p>Načítáme tvoje zrnka…</p>
      </Container>
    );
  }

  const nextReward =
    REWARDS.find((reward) => reward.need > beans) ??
    REWARDS[REWARDS.length - 1];
  const progress = Math.min(100, (beans / nextReward.need) * 100);
  const remaining = Math.max(0, nextReward.need - beans);

  return (
    <Container className={embedded ? undefined : styles.page}>
      {!embedded ? <header className={styles.heading}>
        <p className={styles.eyebrow}>Věrnostní přehled</p>
        <h1>Tvoje zrnka</h1>
        <p>
          Sleduj aktivitu a cestu k připravovaným odměnám na jednom místě.
        </p>
      </header> : null}

      {mode === "local" && auth && !auth.loading ? (
        <p className={styles.localNotice}>
          Zrnka jsou teď uložená pouze v tomto prohlížeči.
          {!auth.session?.user ? (
            <>
              {" "}
              <Link href="/prihlaseni">Přihlásit se</Link>
            </>
          ) : null}
        </p>
      ) : null}

      <section className={styles.summary} aria-labelledby="summary-title">
        <div className={styles.balance}>
          <span id="summary-title">Aktuální stav</span>
          <strong>{beans}</strong>
          <small>zrnek</small>
        </div>
        <div className={styles.progressPanel}>
          <div className={styles.progressHeading}>
            <div>
              <span>Nejbližší odměna</span>
              <strong>{nextReward.title}</strong>
            </div>
            <span>{remaining > 0 ? `Chybí ${remaining}` : "Cíl splněn"}</span>
          </div>
          <div
            className={styles.progressTrack}
            role="progressbar"
            aria-label={`Postup k odměně ${nextReward.title}`}
            aria-valuemin={0}
            aria-valuemax={nextReward.need}
            aria-valuenow={Math.min(beans, nextReward.need)}
          >
            <span style={{ width: `${progress}%` }} />
          </div>
          <p>
            Cíl: {nextReward.need} zrnek · odměna se připravuje
          </p>
        </div>
      </section>

      <div className={styles.columns}>
        <section className={styles.panel} aria-labelledby="earn-title">
          <div className={styles.panelHeading}>
            <p className={styles.kicker}>Denní odměny</p>
            <h2 id="earn-title">Denní úkoly</h2>
          </div>
          <ul className={styles.actionList}>
            <li>
              <div>
                <h3>Navštiv dnes Šetřík</h3>
                <p>Jedno zrnko za první návštěvu v daný den.</p>
              </div>
              <span className={dailyLoginDone ? styles.done : styles.available}>
                {dailyLoginDone ? "Splněno" : "Čeká · +1 zrnko"}
              </span>
            </li>
            <li>
              <div>
                <h3>Přidej nabídku do sledovaných</h3>
                <p>V Akcích klikni u nabídky na Sledovat nabídku. První přidání dne přinese jedno zrnko.</p>
                <Link href="/akce">Prohlédnout akce</Link>
              </div>
              <span
                className={
                  saveProductDoneToday ? styles.done : styles.available
                }
              >
                {saveProductDoneToday ? "Splněno" : "Čeká · +1 zrnko"}
              </span>
            </li>
            <DailyBeansExtraTasks />
          </ul>
        </section>

        <section className={styles.panel} aria-labelledby="activity-title">
          <div className={styles.panelHeading}>
            <p className={styles.kicker}>Pravidelnost</p>
            <h2 id="activity-title">Denní série a aktivita</h2>
          </div>
          <dl className={styles.activityStats}>
            <div>
              <dt>Aktuální série</dt>
              <dd>{streak} dní</dd>
            </div>
            <div>
              <dt>Nejdelší série</dt>
              <dd>{longestStreak} dní</dd>
            </div>
            <div>
              <dt>Násobitel série</dt>
              <dd>{streakMult}×</dd>
            </div>
          </dl>
          <Leaderboard />
        </section>
      </div>

      <section className={styles.rewards} aria-labelledby="rewards-title">
        <div className={styles.panelHeading}>
          <p className={styles.kicker}>Milníky</p>
          <h2 id="rewards-title">Odměny</h2>
          <p>Odměny zatím nejsou dostupné k vyzvednutí.</p>
        </div>
        <ul className={styles.rewardGrid}>
          {REWARDS.map((reward) => {
            const reached = beans >= reward.need;
            return (
              <li key={reward.title}>
                <span>{reached ? "Milník dosažen" : `${reward.need} zrnek`}</span>
                <h3>{reward.title}</h3>
                <p>Připravujeme</p>
                <button type="button" disabled>
                  Zatím nedostupné
                </button>
              </li>
            );
          })}
        </ul>
      </section>

      <section className={styles.coming} aria-labelledby="coming-title">
        <div>
          <p className={styles.kicker}>Další možnosti</p>
          <h2 id="coming-title">Připravujeme</h2>
        </div>
        <ul>
          {COMING_ACTIONS.map((action) => (
            <li key={action}>
              <span>{action}</span>
              <button type="button" disabled>
                Připravujeme
              </button>
            </li>
          ))}
        </ul>
      </section>
    </Container>
  );
}
