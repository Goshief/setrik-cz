// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PlanNakupuClient } from "./PlanNakupuClient";

const state = vi.hoisted(() => ({
  preferences: { label: "Praha", city: "Praha", postcode: "", latitude: null, longitude: null, radiusKm: 5, maxStores: 2, updatedAt: null as string | null },
  query: vi.fn(),
}));
vi.mock("@/hooks/useShoppingList", () => ({ useShoppingList: () => ({ entries: [] }) }));
vi.mock("@/components/LocationPreferences", () => ({
  readLocationPreferences: () => ({ ...state.preferences }),
  writeLocationPreferences: vi.fn(),
}));
vi.mock("@/lib/shoppingPlan", () => ({
  computeShoppingPlan: () => ({ itemCount: 0, coveredItemCount: 0, possibleSavingsKc: null, variants: [], storeLimitVariants: [] }),
}));
vi.mock("@/lib/supabase/browser", () => ({
  createBrowserSupabaseClient: () => ({ from: () => ({ select: () => ({ eq: state.query }) }) }),
}));

let root: Root;
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  state.preferences = { label: "Praha", city: "Praha", postcode: "", latitude: null, longitude: null, radiusKm: 5, maxStores: 2, updatedAt: null };
  state.query.mockReset().mockResolvedValue({ data: [], error: null });
  root = createRoot(document.createElement("div"));
});
afterEach(async () => {
  await act(async () => root.unmount());
  vi.unstubAllGlobals();
});

async function refreshLocation() {
  await act(async () => window.dispatchEvent(new Event("setrik-location-changed")));
}

describe("PlanNakupuClient branch requests", () => {
  it("keeps the branch selection when only the store limit or metadata changes", async () => {
    await act(async () => root.render(createElement(PlanNakupuClient, { offers: [] })));
    expect(state.query).toHaveBeenCalledTimes(1);
    state.preferences = { ...state.preferences, maxStores: 3, updatedAt: "2026-10-02" };
    await refreshLocation();
    expect(state.query).toHaveBeenCalledTimes(1);
    await act(async () => window.dispatchEvent(new Event("storage")));
    expect(state.query).toHaveBeenCalledTimes(1);

    state.preferences = { ...state.preferences, city: "Brno" };
    await refreshLocation();
    expect(state.query).toHaveBeenCalledTimes(2);
    state.preferences = { ...state.preferences, radiusKm: 10 };
    await refreshLocation();
    expect(state.query).toHaveBeenCalledTimes(3);
  });
});
