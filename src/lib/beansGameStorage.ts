/**
 * Demo „zrnka“ — uložené v prohlížeči. Později lze nahradit tabulkou v Supabase.
 */
const KEY = "setrik_beans_game_v1";

export type BeansGameState = {
  beans: number;
  streak: number;
  lastVisitYmd: string | null;
  /** Poslední den, kdy proběhl bonus za denní přihlášení do hry (+1 zrnko). */
  lastDailyBonusYmd: string | null;
  /** taskId → poslední den, kdy hráč úkol „vybral“ (pro opakovatelné 1× denně). */
  taskLastClaimYmd: Record<string, string>;
};

function todayYmd(): string {
  return new Date().toISOString().slice(0, 10);
}

function daysBetween(aYmd: string, bYmd: string): number {
  const a = new Date(`${aYmd}T12:00:00`).getTime();
  const b = new Date(`${bYmd}T12:00:00`).getTime();
  return Math.round((a - b) / 86400000);
}

export function loadBeansGameState(): BeansGameState {
  if (typeof window === "undefined") {
    return defaultState();
  }
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return defaultState();
    const p = JSON.parse(raw) as Partial<BeansGameState>;
    return {
      beans: typeof p.beans === "number" && p.beans >= 0 ? p.beans : 0,
      streak: typeof p.streak === "number" && p.streak >= 0 ? p.streak : 0,
      lastVisitYmd:
        typeof p.lastVisitYmd === "string" ? p.lastVisitYmd : null,
      lastDailyBonusYmd:
        typeof p.lastDailyBonusYmd === "string"
          ? p.lastDailyBonusYmd
          : null,
      taskLastClaimYmd:
        p.taskLastClaimYmd && typeof p.taskLastClaimYmd === "object"
          ? p.taskLastClaimYmd
          : {},
    };
  } catch {
    return defaultState();
  }
}

function defaultState(): BeansGameState {
  return {
    beans: 0,
    streak: 0,
    lastVisitYmd: null,
    lastDailyBonusYmd: null,
    taskLastClaimYmd: {},
  };
}

export function saveBeansGameState(s: BeansGameState): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* ignore */
  }
}

/**
 * Při načtení stránky: aktualizace streaku a případný denní bonus za „otevření“.
 */
export function applyDailyVisitAndBonus(prev: BeansGameState): BeansGameState {
  const today = todayYmd();
  const { taskLastClaimYmd } = {
    ...prev,
    taskLastClaimYmd: { ...prev.taskLastClaimYmd },
  };
  let { beans, streak, lastVisitYmd, lastDailyBonusYmd } = prev;

  if (!lastVisitYmd) {
    streak = 1;
  } else if (lastVisitYmd === today) {
    /* už dnes navštíveno */
  } else {
    const gap = daysBetween(today, lastVisitYmd);
    if (gap === 1) streak += 1;
    else streak = 1;
  }
  lastVisitYmd = today;

  if (lastDailyBonusYmd !== today) {
    beans += 1;
    lastDailyBonusYmd = today;
  }

  return {
    beans,
    streak,
    lastVisitYmd,
    lastDailyBonusYmd,
    taskLastClaimYmd,
  };
}

export function claimTaskOncePerDay(
  prev: BeansGameState,
  taskId: string,
  rewardBeans: number,
): BeansGameState {
  const today = todayYmd();
  if (prev.taskLastClaimYmd[taskId] === today) return prev;
  return {
    ...prev,
    beans: prev.beans + rewardBeans,
    taskLastClaimYmd: { ...prev.taskLastClaimYmd, [taskId]: today },
  };
}

export function streakBonusMultiplier(streak: number): number {
  if (streak >= 14) return 1.5;
  if (streak >= 7) return 1.25;
  if (streak >= 5) return 1.1;
  return 1;
}
