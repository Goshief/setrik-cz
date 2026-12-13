import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { BeansGameClient } from "./BeansGameClient";

vi.mock("@/components/AuthProvider", () => ({
  useAuthOptional: () => ({ loading: false, session: null }),
}));

vi.mock("@/hooks/useBeans", () => ({
  useBeans: () => ({
    beans: 17,
    streak: 3,
    longestStreak: 6,
    streakMult: 1,
    loading: false,
    hydrated: true,
    mode: "local",
    dailyLoginDone: true,
    saveProductDoneToday: false,
  }),
}));

vi.mock("@/components/Leaderboard", () => ({
  Leaderboard: () => createElement("div", null, "Žebříček"),
}));

describe("BeansGameClient", () => {
  it("zobrazí vlastní počet zrnek pouze jednou", () => {
    const html = renderToStaticMarkup(createElement(BeansGameClient));

    expect(html.match(/>17</g)).toHaveLength(1);
    expect(html).toContain("Tvoje zrnka");
  });

  it("ukáže odlišný stav splněné návštěvy a čekajícího sledování", () => {
    const html = renderToStaticMarkup(createElement(BeansGameClient));

    expect(html).toContain("Denní úkoly");
    expect(html).toMatch(/Navštiv dnes Šetřík[\s\S]*?>Splněno</);
    expect(html).toMatch(/Přidej nabídku do sledovaných[\s\S]*?>Čeká · \+1 zrnko</);
  });

  it("nehotové akce a odměny jsou jasně označené a deaktivované", () => {
    const html = renderToStaticMarkup(createElement(BeansGameClient));

    expect(html).toContain("Připravujeme");
    expect(html).toContain("Zatím nedostupné");
    expect(html.match(/disabled=""/g)?.length).toBeGreaterThanOrEqual(7);
    expect(html).not.toContain("demo");
  });
});
