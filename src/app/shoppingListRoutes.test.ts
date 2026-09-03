import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

function source(relativePath: string): string {
  return readFileSync(new URL(relativePath, import.meta.url), "utf8");
}

describe("shopping list routes", () => {
  it("/mapa používá permanentní redirect na kanonickou route", () => {
    const mapa = source("./mapa/page.tsx");
    expect(mapa).toContain('import { permanentRedirect } from "next/navigation"');
    expect(mapa).toContain('permanentRedirect("/muj-nakupni-seznam")');
  });

  it("nová route vykreslí existující ShoppingListClient a má canonical metadata", () => {
    const page = source("./muj-nakupni-seznam/page.tsx");
    expect(page).toContain('ShoppingListClient } from "@/app/nabidkova-karta/ShoppingListClient"');
    expect(page).toContain("<ShoppingListClient");
    expect(page).toContain("offers={offers}");
    expect(page).toContain("sharedEntries={decodeSharedShoppingList(share)}");
    expect(page).toContain('absolute: "Můj nákupní seznam | Šetřík"');
    expect(page).toContain('canonical: "/muj-nakupni-seznam"');
  });

  it("homepage fyzicky vykresluje kompaktní panel z hydratovaného feedu", () => {
    const homeFeed = source("./HomeFeedView.tsx");
    expect(homeFeed).toContain("<HomeLandingLiveProvider");
    expect(homeFeed).toContain("<HomeCartStripLive");
    expect(homeFeed).toContain("<HomeShoppingListPanelLive");
    expect(homeFeed).toContain("<HomeLeafletsBlockLive");
    expect(homeFeed).not.toContain("<HomeShoppingListPanel offers={offers} />");
    expect(homeFeed).not.toContain("<HomeLeafletsBlock offers={offers} />");
    expect(homeFeed).not.toContain("<HomeCartStrip offerSavingsById=");
  });
});
