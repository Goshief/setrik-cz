// @vitest-environment jsdom
import { act, createElement, StrictMode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ShoppingPlanInline } from "./ShoppingPlanInline";

const state = vi.hoisted(() => ({ entryCount: 1 }));
vi.mock("@/hooks/useShoppingList", () => ({
  useShoppingList: () => ({ entries: Array.from({ length: state.entryCount }, () => ({})) }),
}));
vi.mock("@/app/plan-nakupu/PlanNakupuClient", () => ({
  PlanNakupuClient: () => createElement("p", null, "Načtený plán"),
}));

let container: HTMLDivElement;
let root: Root;
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  state.entryCount = 1;
  window.history.replaceState(null, "", "/muj-nakupni-seznam#plan-nakupu");
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});
afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
});

async function render() {
  await act(async () => root.render(createElement(StrictMode, null, createElement(ShoppingPlanInline))));
}

describe("ShoppingPlanInline client requests", () => {
  it.each(["network", "http", "json"])("keeps a %s failure visible until a manual retry", async (failure) => {
    const fetchMock = vi.fn().mockImplementationOnce(async () => {
      if (failure === "network") throw new Error("offline");
      return { ok: failure !== "http", json: async () => {
        if (failure === "json") throw new Error("invalid json");
        return {};
      } };
    }).mockResolvedValue({ ok: true, json: async () => ({ offers: [] }) });
    vi.stubGlobal("fetch", fetchMock);
    await render();
    state.entryCount = 2;
    await render();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(container.querySelector('[role="alert"]')?.textContent).toContain("nepodařilo načíst");
    expect(container.querySelector("button")?.disabled).toBe(false);

    await act(async () => container.querySelector("button")!.click());
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(container.textContent).toContain("Načtený plán");
    expect(container.querySelector('[role="alert"]')).toBeNull();
    await render();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("deduplicates pending autoloads under StrictMode", async () => {
    let finish!: (response: { ok: boolean; json: () => Promise<{ offers: never[] }> }) => void;
    const fetchMock = vi.fn(() => new Promise((resolve) => { finish = resolve; }));
    vi.stubGlobal("fetch", fetchMock);
    await render();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(container.querySelector("button")?.disabled).toBe(true);
    await act(async () => finish({ ok: true, json: async () => ({ offers: [] }) }));
    expect(container.textContent).toContain("Načtený plán");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("waits for entries on a hash visit and for a click without the hash", async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ offers: [] }) });
    vi.stubGlobal("fetch", fetchMock);
    state.entryCount = 0;
    await render();
    expect(fetchMock).not.toHaveBeenCalled();
    state.entryCount = 1;
    window.history.replaceState(null, "", "/muj-nakupni-seznam");
    await render();
    expect(fetchMock).not.toHaveBeenCalled();
    await act(async () => container.querySelector("button")!.click());
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
