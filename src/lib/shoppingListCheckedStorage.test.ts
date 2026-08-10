import { afterEach, describe, expect, it, vi } from "vitest";
import {
  loadCheckedListKeys,
  saveCheckedListKeys,
} from "./shoppingListCheckedStorage";

describe("shopping-list checked persistence", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("uloží a po novém načtení obnoví stav koupeno", () => {
    const stored = new Map<string, string>();
    vi.stubGlobal("window", {});
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => stored.get(key) ?? null,
      setItem: (key: string, value: string) => stored.set(key, value),
    });

    saveCheckedListKeys(new Set(["m:mléko", "p:107"]));
    expect([...loadCheckedListKeys()]).toEqual(["m:mléko", "p:107"]);
  });

  it("poškozená data bezpečně ignoruje", () => {
    vi.stubGlobal("window", {});
    vi.stubGlobal("localStorage", {
      getItem: () => "{not-json",
    });
    expect(loadCheckedListKeys()).toEqual(new Set());
  });
});
